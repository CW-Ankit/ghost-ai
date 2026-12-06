'use client'

import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import {
  ReactFlow,
  Background,
  MiniMap,
  useReactFlow,
  useViewport,
  MarkerType,
  BackgroundVariant,
  addEdge,
  type Connection,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useLiveblocksFlow } from '@liveblocks/react-flow'
import {
  useMutation as useLiveblocksMutation,
  useUndo,
  useRedo,
  useCanUndo,
  useCanRedo,
  useHistory,
  useUpdateMyPresence,
} from '@liveblocks/react'
import { LiveObject, LiveMap, type Json, type JsonObject, type LsonObject } from '@liveblocks/client'
import { CanvasNode } from './nodes/canvas-node'
import { TextNode } from './nodes/text-node'
import { FreehandNode } from './nodes/freehand-node'
import { FrameNode } from './nodes/frame-node'
import { CanvasEdge } from './edges/canvas-edge'
import { CanvasToolbar } from './toolbar'
import { CanvasControlBar } from './canvas-control-bar'
import { PresenceAvatars } from './presence-avatars'
import { CollaboratorSelections, LiveCursors } from './live-cursors'
import { CanvasContextProvider, useCanvasContext } from '../context/canvas-context'
import { CanvasToolProvider, useCanvasTool } from '../context/canvas-tool-context'
import { PropertiesPanel } from './properties-panel'
import { ShortcutsDialog } from './shortcuts-dialog'
import { ContextMenu, ContextMenuState } from './context-menu'
import { GhostConnecting, GhostEmptyCanvas } from '@/components/illustrations'
import { useKeyboardShortcuts } from '@/features/editor/canvas/hooks/use-keyboard-shortcuts'
import { useCanvasAutosave } from '@/features/editor/canvas/hooks/use-canvas-autosave'
import { useAppSettings } from '@/hooks/use-app-settings'
import { useSaveContext } from '../context/save-context'
import {
  CanvasNode as CanvasNodeType,
  CanvasEdge as CanvasEdgeType,
  NODE_COLORS,
  NodeShape,
  CanvasTool,
  SerializedCanvasNode,
  SerializedCanvasEdge,
} from '@/lib/canvas/types'
import {
  createCanvasNodeId,
  markNodeForAutoEdit,
  isEditableEventTarget,
  parseCanvasSnapshot,
} from '@/features/editor/canvas/lib/canvas-helpers'
import {
  buildSmoothFreehandPath,
  hashNodeSeed,
  simplifyFreehandPoints,
} from '@/features/editor/canvas/lib/rough-shape'
import {
  autoLayoutCanvasGraph,
  cloneSelectionWithEdges,
  computeAlignmentGuides,
  findElementsHitBySegment,
  findEnclosedNodeIds,
  findEnclosingFrame,
  getNodeDimensions,
  HorizontalAlignmentGuide,
  mapConnectorSettingToEdgeLineType,
  nudgeSelectedNodes,
  reorderNodesLayer,
  resolveOptimalHandles,
  VerticalAlignmentGuide,
} from '@/features/editor/canvas/lib/canvas-actions'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'
import { useParams } from 'next/navigation'

const nodeTypes = {
  canvasNode: CanvasNode,
  textNode: TextNode,
  freehandNode: FreehandNode,
  frameNode: FrameNode,
}

const edgeTypes = {
  canvasEdge: CanvasEdge,
}

// Map tool name -> ReactFlow interaction mode
const SHAPE_TOOLS = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
] as const
type ShapeTool = (typeof SHAPE_TOOLS)[number]

function isShapeTool(tool: CanvasTool): tool is ShapeTool {
  return (SHAPE_TOOLS as readonly string[]).includes(tool)
}

function getDefaultNodeSize(shape: NodeShape): { width: number; height: number } {
  if (shape === 'frame') return { width: 420, height: 280 }
  if (shape === 'circle') return { width: 96, height: 96 }
  if (shape === 'diamond') return { width: 132, height: 96 }
  return { width: 160, height: 76 }
}

const BACKGROUND_VARIANTS: Record<'dots' | 'lines' | 'crosses', BackgroundVariant> = {
  dots: BackgroundVariant.Dots,
  lines: BackgroundVariant.Lines,
  crosses: BackgroundVariant.Cross,
}

/**
 * True when a mouse event happened on the canvas surface itself (pane or
 * background) and not on a node, edge, handle, or floating UI that is rendered
 * inside the canvas wrapper (toolbar, control bar, avatars, menus).
 */
function isCanvasSurfaceTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('.react-flow__node') || target.closest('.react-flow__edge')) return false
  return Boolean(target.closest('.react-flow__pane') || target.closest('.react-flow__background'))
}

// Liveblocks storage is untyped in this room (no schema), so the flow object
// is narrowed to this shape wherever it is read or written.
type FlowNodesMap = LiveMap<string, LiveObject<LsonObject>>
type FlowEdgesMap = LiveMap<string, LiveObject<LsonObject>>

function isJsonValue(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return true
  }
  if (Array.isArray(value)) return value.every(isJsonValue)
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).every(isJsonValue)
  }
  return false
}

function toJsonObject(data: Record<string, unknown> | object | undefined): JsonObject {
  if (!data || typeof data !== 'object') return {}
  const props: JsonObject = {}
  for (const [key, value] of Object.entries(data)) {
    if (isJsonValue(value)) props[key] = value
  }
  return props
}

function CanvasInner({ projectId }: { projectId: string }) {
  const params = useParams()
  const roomId = params?.roomId as string
  const { isReadOnly } = useCanvasContext()
  const { activeTool, setTool, toolLocked, toolDefaults } = useCanvasTool()
  const { settings } = useAppSettings()

  const { nodes, edges, onNodesChange, onEdgesChange, onDelete } =
    useLiveblocksFlow<CanvasNodeType, CanvasEdgeType>()

  const {
    screenToFlowPosition,
    zoomIn,
    zoomOut,
    zoomTo,
    setCenter,
    fitView,
    getNodes,
    getEdges,
    getNode,
    deleteElements,
    setNodes,
    setEdges,
  } = useReactFlow<CanvasNodeType, CanvasEdgeType>()

  const { x: viewportX, y: viewportY, zoom } = useViewport()
  const undo = useUndo()
  const redo = useRedo()
  const canUndo = useCanUndo()
  const canRedo = useCanRedo()
  const history = useHistory()
  const updateMyPresence = useUpdateMyPresence()

  // ——— Export visibility override (ensures culled off-screen nodes mount before capture) ———
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    const onPrepare = (event: Event) => {
      const detail = (event as CustomEvent<{ setNodes?: (nds: CanvasNodeType[]) => void }>).detail
      detail?.setNodes?.(getNodes())
      setIsExporting(true)
    }
    const onDone = () => setIsExporting(false)
    window.addEventListener('ghost:export-prepare', onPrepare)
    window.addEventListener('ghost:export-done', onDone)
    return () => {
      window.removeEventListener('ghost:export-prepare', onPrepare)
      window.removeEventListener('ghost:export-done', onDone)
    }
  }, [getNodes])

  // ——— Spacebar temporary pan (Excalidraw-style) ———
  const [isSpacePanning, setIsSpacePanning] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isEditableEventTarget(e.target)) return
      e.preventDefault()
      setIsSpacePanning(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsSpacePanning(false)
    }
    const onBlur = () => setIsSpacePanning(false)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  // ——— Freehand drawing state ———
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawScreenPoints, setDrawScreenPoints] = useState<{ x: number; y: number }[]>([])
  const isDrawingRef = useRef(false)
  const drawPointsRef = useRef<{ x: number; y: number }[]>([])

  // ——— Drag-to-place shape / frame state ———
  const [shapeDrag, setShapeDrag] = useState<{
    start: { x: number; y: number }
    current: { x: number; y: number }
    shiftKey: boolean
  } | null>(null)
  const shapeDragRef = useRef<{
    start: { x: number; y: number }
    current: { x: number; y: number }
    shiftKey: boolean
  } | null>(null)

  // ——— Drag-to-connect arrow state ———
  const [arrowDrag, setArrowDrag] = useState<{
    start: { x: number; y: number }
    current: { x: number; y: number }
    sourceNodeId: string
    targetNodeId: string | null
  } | null>(null)
  const arrowDragRef = useRef<{
    start: { x: number; y: number }
    current: { x: number; y: number }
    sourceNodeId: string
    targetNodeId: string | null
  } | null>(null)

  // ——— Sweeping eraser trail state ———
  const [isErasing, setIsErasing] = useState(false)
  const [eraserTrailScreen, setEraserTrailScreen] = useState<{ x: number; y: number }[]>([])
  const isErasingRef = useRef(false)
  const lastEraserFlowRef = useRef<{ x: number; y: number } | null>(null)
  const pendingEraseNodesRef = useRef<Set<string>>(new Set())
  const pendingEraseEdgesRef = useRef<Set<string>>(new Set())

  // ——— Smart alignment guides & drop-over-frame highlight ———
  const [snapGuides, setSnapGuides] = useState<{
    vertical: VerticalAlignmentGuide | null
    horizontal: HorizontalAlignmentGuide | null
  }>({ vertical: null, horizontal: null })
  const [dropTargetFrameId, setDropTargetFrameId] = useState<string | null>(null)

  // ——— Frame drag child tracking ———
  const frameDragRef = useRef<{
    frameId: string
    startFramePos: { x: number; y: number }
    children: { id: string; startPos: { x: number; y: number } }[]
  } | null>(null)

  // ——— Context menu state ———
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  // ——— Clipboard state (nodes + internal edges) ———
  const clipboardRef = useRef<{
    nodes: CanvasNodeType[]
    edges: CanvasEdgeType[]
    pasteCount: number
  }>({ nodes: [], edges: [], pasteCount: 0 })
  const [hasClipboard, setHasClipboard] = useState(false)

  const handleCopySelection = useCallback(() => {
    const selected = getNodes().filter((n) => n.selected)
    if (selected.length === 0) return
    const selectedIds = new Set(selected.map((n) => n.id))
    const internalEdges = getEdges().filter(
      (e) => selectedIds.has(e.source) && selectedIds.has(e.target)
    )
    clipboardRef.current = {
      nodes: selected,
      edges: internalEdges,
      pasteCount: 0,
    }
    setHasClipboard(true)
  }, [getNodes, getEdges])

  const handlePasteClipboard = useCallback(
    (targetFlowCenter?: { x: number; y: number }) => {
      const clip = clipboardRef.current
      if (clip.nodes.length === 0) return

      let offset = { x: 24 * (clip.pasteCount + 1), y: 24 * (clip.pasteCount + 1) }
      if (targetFlowCenter) {
        const minX = Math.min(...clip.nodes.map((n) => n.position.x))
        const minY = Math.min(...clip.nodes.map((n) => n.position.y))
        const maxX = Math.max(...clip.nodes.map((n) => n.position.x + getNodeDimensions(n).width))
        const maxY = Math.max(...clip.nodes.map((n) => n.position.y + getNodeDimensions(n).height))
        const centerX = (minX + maxX) / 2
        const centerY = (minY + maxY) / 2
        offset = { x: targetFlowCenter.x - centerX, y: targetFlowCenter.y - centerY }
      } else {
        clipboardRef.current = { ...clip, pasteCount: clip.pasteCount + 1 }
      }

      const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(clip.nodes, clip.edges, offset)
      setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...clonedNodes])
      if (clonedEdges.length > 0) {
        setEdges((eds) => [...eds.map((e) => ({ ...e, selected: false })), ...clonedEdges])
      }
    },
    [setNodes, setEdges]
  )

  const handleZoomIn = useCallback(() => zoomIn({ duration: 240 }), [zoomIn])
  const handleZoomOut = useCallback(() => zoomOut({ duration: 240 }), [zoomOut])
  const handleFitView = useCallback(() => fitView({ duration: 300 }), [fitView])

  // ——— Broadcast selected node IDs to collaborators (only when selection changes) ———
  const lastBroadcastSelectionRef = useRef<string>('')
  useEffect(() => {
    if (!nodes) return
    const selectedIds = nodes.filter((n) => n.selected).map((n) => n.id)
    const key = selectedIds.join(',')
    if (key !== lastBroadcastSelectionRef.current) {
      lastBroadcastSelectionRef.current = key
      updateMyPresence({ selectedNodeIds: selectedIds })
    }
  }, [nodes, updateMyPresence])

  // ——— Deterministic topological auto-layout ("Tidy Graph") ———
  const handleAutoLayout = useCallback(() => {
    if (isReadOnly) return
    const currentNodes = getNodes()
    const currentEdges = getEdges()
    const { nodes: laidOutNodes, edges: laidOutEdges } = autoLayoutCanvasGraph(
      currentNodes,
      currentEdges
    )
    setNodes(laidOutNodes)
    setEdges(laidOutEdges)
    setTimeout(() => fitView({ duration: 340, padding: 0.2 }), 60)
  }, [isReadOnly, getNodes, getEdges, setNodes, setEdges, fitView])

  // ——— Finish freehand drawing (smooth quadratic ink) ———
  const finishFreehand = useCallback(() => {
    isDrawingRef.current = false
    setIsDrawing(false)
    setDrawScreenPoints([])
    const points = drawPointsRef.current
    drawPointsRef.current = []
    if (points.length < 2) return

    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const maxX = Math.max(...xs)
    const maxY = Math.max(...ys)
    const w = Math.max(maxX - minX, 20)
    const h = Math.max(maxY - minY, 20)

    const localPoints = points.map((pt) => ({ x: pt.x - minX, y: pt.y - minY }))
    const simplified = simplifyFreehandPoints(localPoints, 1.35)
    const pathData = buildSmoothFreehandPath(simplified)
    const activeStroke =
      NODE_COLORS[toolDefaults.color]?.stroke || 'var(--text-primary)'

    const newNode: CanvasNodeType = {
      id: createCanvasNodeId('freehand'),
      type: 'freehandNode',
      position: { x: minX, y: minY },
      style: { width: w, height: h },
      data: {
        label: '',
        shape: 'freehand',
        color: toolDefaults.color,
        pathData,
        viewBoxWidth: w,
        viewBoxHeight: h,
        strokeColor: activeStroke,
        strokeWidth: toolDefaults.strokeWidth,
        opacity: toolDefaults.opacity,
      },
    }
    setNodes((nds) => [...nds, newNode])
    if (!toolLocked) setTool('select')
  }, [setNodes, setTool, toolLocked, toolDefaults])

  // ——— Finish shape / frame drag-to-place ———
  const finishShapeDrag = useCallback(() => {
    const drag = shapeDragRef.current
    shapeDragRef.current = null
    setShapeDrag(null)
    if (!drag || !isShapeTool(activeTool)) return

    const shape: NodeShape = activeTool
    const dx = Math.abs(drag.current.x - drag.start.x)
    const dy = Math.abs(drag.current.y - drag.start.y)
    let position: { x: number; y: number }
    let width: number
    let height: number

    if (dx < 8 && dy < 8) {
      const defaults = getDefaultNodeSize(shape)
      width = defaults.width
      height = defaults.height
      position = screenToFlowPosition({
        x: drag.start.x - width / 2,
        y: drag.start.y - height / 2,
      })
    } else {
      let endX = drag.current.x
      let endY = drag.current.y
      if (drag.shiftKey) {
        const size = Math.max(Math.abs(endX - drag.start.x), Math.abs(endY - drag.start.y))
        endX = drag.start.x + Math.sign(endX - drag.start.x || 1) * size
        endY = drag.start.y + Math.sign(endY - drag.start.y || 1) * size
      }
      const startFlow = screenToFlowPosition({ x: drag.start.x, y: drag.start.y })
      const endFlow = screenToFlowPosition({ x: endX, y: endY })
      position = {
        x: Math.min(startFlow.x, endFlow.x),
        y: Math.min(startFlow.y, endFlow.y),
      }
      width = Math.max(Math.abs(endFlow.x - startFlow.x), 48)
      height = Math.max(Math.abs(endFlow.y - startFlow.y), 40)
    }

    const id = createCanvasNodeId(shape)
    const isFrame = shape === 'frame'
    const newNode: CanvasNodeType = {
      id,
      type: isFrame ? 'frameNode' : 'canvasNode',
      position,
      style: { width, height },
      ...(isFrame ? { zIndex: -10 } : {}),
      data: {
        label: isFrame ? 'Container' : '',
        shape,
        color: isFrame && toolDefaults.color === 'default' ? 'teal' : toolDefaults.color,
        fillStyle: toolDefaults.fillStyle,
        borderStyle: isFrame ? 'dashed' : toolDefaults.borderStyle,
        strokeWidth: toolDefaults.strokeWidth,
        roughness: toolDefaults.roughness,
        roundness: toolDefaults.roundness,
        fontSize: toolDefaults.fontSize,
        textAlign: toolDefaults.textAlign,
        opacity: toolDefaults.opacity,
        seed: hashNodeSeed(id),
      },
    }
    setNodes((nds) => (isFrame ? [newNode, ...nds] : [...nds, newNode]))
    if (!toolLocked) setTool('select')
  }, [activeTool, screenToFlowPosition, setNodes, setTool, toolLocked, toolDefaults])

  // ——— Find node hit by flow coordinates (ignoring frames unless fallback) ———
  const findNodeAtFlowPosition = useCallback(
    (flowPos: { x: number; y: number }, excludeId?: string) => {
      const candidates = getNodes().filter((n) => {
        if (n.id === excludeId) return false
        const { width, height } = getNodeDimensions(n)
        return (
          flowPos.x >= n.position.x &&
          flowPos.x <= n.position.x + width &&
          flowPos.y >= n.position.y &&
          flowPos.y <= n.position.y + height
        )
      })
      return candidates.find((n) => n.data?.shape !== 'frame') ?? candidates[0] ?? null
    },
    [getNodes]
  )

  // ——— Styled connection & reconnection (honors app connector settings) ———
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (isReadOnly || !connection.source || !connection.target) return
      const newEdge: CanvasEdgeType = {
        id: createCanvasNodeId('edge'),
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
        type: 'canvasEdge',
        data: {
          label: '',
          lineType: mapConnectorSettingToEdgeLineType(settings.defaultConnectorStyle),
          lineStyle: 'solid',
          arrowType: settings.defaultArrowhead,
          strokeWidth: 1.5,
        },
      }
      setEdges((eds) => addEdge(newEdge, eds))
    },
    [isReadOnly, settings.defaultConnectorStyle, settings.defaultArrowhead, setEdges]
  )

  const handleReconnect = useCallback(
    (oldEdge: CanvasEdgeType, newConnection: Connection) => {
      if (isReadOnly || !newConnection.source || !newConnection.target) return
      setEdges((eds) =>
        eds.map((e) =>
          e.id === oldEdge.id
            ? {
                ...e,
                source: newConnection.source!,
                target: newConnection.target!,
                sourceHandle: newConnection.sourceHandle ?? null,
                targetHandle: newConnection.targetHandle ?? null,
              }
            : e
        )
      )
    },
    [isReadOnly, setEdges]
  )

  // ——— Finish drag-to-connect arrow ———
  const finishArrowDrag = useCallback(() => {
    const drag = arrowDragRef.current
    arrowDragRef.current = null
    setArrowDrag(null)
    if (!drag) return

    const targetFlow = screenToFlowPosition({ x: drag.current.x, y: drag.current.y })
    const sourceNode = getNode(drag.sourceNodeId)
    const targetNode = findNodeAtFlowPosition(targetFlow, drag.sourceNodeId)
    if (!sourceNode || !targetNode) return

    const { sourceHandle, targetHandle } = resolveOptimalHandles(sourceNode, targetNode)
    handleConnect({
      source: drag.sourceNodeId,
      target: targetNode.id,
      sourceHandle,
      targetHandle,
    })
    if (!toolLocked) setTool('select')
  }, [screenToFlowPosition, getNode, findNodeAtFlowPosition, handleConnect, toolLocked, setTool])

  // ——— Finish sweeping eraser ———
  const finishSweepingEraser = useCallback(() => {
    isErasingRef.current = false
    lastEraserFlowRef.current = null
    setIsErasing(false)
    setEraserTrailScreen([])

    const nodeIds = Array.from(pendingEraseNodesRef.current)
    const edgeIds = Array.from(pendingEraseEdgesRef.current)
    pendingEraseNodesRef.current.clear()
    pendingEraseEdgesRef.current.clear()

    if (nodeIds.length > 0 || edgeIds.length > 0) {
      deleteElements({
        nodes: nodeIds.map((id) => ({ id })),
        edges: edgeIds.map((id) => ({ id })),
      })
    }
  }, [deleteElements])

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      updateMyPresence({ cursor: position })

      if (isErasingRef.current) {
        if (event.buttons === 0) {
          finishSweepingEraser()
          return
        }
        const prevFlow = lastEraserFlowRef.current || position
        const hits = findElementsHitBySegment(prevFlow, position, getNodes(), getEdges())
        hits.nodeIds.forEach((nid) => pendingEraseNodesRef.current.add(nid))
        hits.edgeIds.forEach((eid) => pendingEraseEdgesRef.current.add(eid))
        lastEraserFlowRef.current = position
        setEraserTrailScreen((pts) => [...pts.slice(-18), { x: event.clientX, y: event.clientY }])
        return
      }

      if (isDrawingRef.current) {
        if (event.buttons === 0) {
          finishFreehand()
          return
        }
        drawPointsRef.current = [...drawPointsRef.current, position]
        setDrawScreenPoints((pts) => [...pts, { x: event.clientX, y: event.clientY }])
        return
      }

      if (arrowDragRef.current && activeTool === 'arrow') {
        if (event.buttons === 0) {
          finishArrowDrag()
          return
        }
        const hoveredTarget = findNodeAtFlowPosition(position, arrowDragRef.current.sourceNodeId)
        const next = {
          ...arrowDragRef.current,
          current: { x: event.clientX, y: event.clientY },
          targetNodeId: hoveredTarget?.id ?? null,
        }
        arrowDragRef.current = next
        setArrowDrag(next)
        return
      }

      if (shapeDragRef.current && isShapeTool(activeTool)) {
        if (event.buttons === 0) {
          finishShapeDrag()
          return
        }
        const next = {
          ...shapeDragRef.current,
          current: { x: event.clientX, y: event.clientY },
          shiftKey: event.shiftKey,
        }
        shapeDragRef.current = next
        setShapeDrag(next)
      }
    },
    [
      screenToFlowPosition,
      updateMyPresence,
      activeTool,
      getNodes,
      getEdges,
      findNodeAtFlowPosition,
      finishSweepingEraser,
      finishFreehand,
      finishShapeDrag,
      finishArrowDrag,
    ]
  )

  const handleMouseLeave = useCallback(() => {
    updateMyPresence({ cursor: null })
  }, [updateMyPresence])

  // ——— Window-level mouseup fallback ———
  const shapeDragActive = shapeDrag !== null
  const arrowDragActive = arrowDrag !== null
  useEffect(() => {
    if (isReadOnly || (!isDrawing && !shapeDragActive && !arrowDragActive && !isErasing)) return
    const handleGestureEnd = () => {
      if (isErasingRef.current) finishSweepingEraser()
      else if (isDrawingRef.current) finishFreehand()
      else if (shapeDragRef.current) finishShapeDrag()
      else if (arrowDragRef.current) finishArrowDrag()
    }
    window.addEventListener('mouseup', handleGestureEnd)
    window.addEventListener('pointerup', handleGestureEnd)
    return () => {
      window.removeEventListener('mouseup', handleGestureEnd)
      window.removeEventListener('pointerup', handleGestureEnd)
    }
  }, [
    isReadOnly,
    isDrawing,
    isErasing,
    shapeDragActive,
    arrowDragActive,
    finishSweepingEraser,
    finishFreehand,
    finishShapeDrag,
    finishArrowDrag,
  ])

  // ——— Keyboard shortcuts ———
  useKeyboardShortcuts({
    zoomIn: handleZoomIn,
    zoomOut: handleZoomOut,
    undo: isReadOnly ? () => {} : undo,
    redo: isReadOnly ? () => {} : redo,
    canUndo: !isReadOnly && canUndo,
    canRedo: !isReadOnly && canRedo,
  })

  // Clipboard, selection, nudge, zoom & layer keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return

      const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.userAgent)
      const isModifier = isMac ? e.metaKey : e.ctrlKey

      // Navigation shortcuts (available to both editors and read-only viewers)
      if (isModifier && e.key === '0') {
        e.preventDefault()
        zoomTo(1, { duration: 240 })
        return
      }
      if (!isModifier && e.shiftKey && e.code === 'Digit1') {
        e.preventDefault()
        fitView({ duration: 300, padding: 0.2 })
        return
      }
      if (!isModifier && e.shiftKey && e.code === 'Digit2') {
        e.preventDefault()
        const selected = getNodes().filter((n) => n.selected)
        if (selected.length > 0) {
          fitView({ nodes: selected, duration: 300, padding: 0.35 })
        }
        return
      }

      if (isReadOnly) return

      if (e.key === 'Escape' && activeTool === 'select') {
        const hasSelected = getNodes().some((n) => n.selected) || getEdges().some((edge) => edge.selected)
        if (hasSelected) {
          setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)))
          setEdges((eds) => eds.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)))
        }
        return
      }

      if (isModifier && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        setNodes((nds) => nds.map((n) => (n.selected ? n : { ...n, selected: true })))
        setEdges((eds) => eds.map((edge) => (edge.selected ? edge : { ...edge, selected: true })))
        return
      }

      if (isModifier && e.key.toLowerCase() === 'c') {
        handleCopySelection()
        return
      }

      if (isModifier && e.key.toLowerCase() === 'x') {
        handleCopySelection()
        const selectedUnlocked = getNodes().filter((n) => n.selected && !n.data?.locked)
        const selectedEdges = getEdges().filter((edge) => edge.selected)
        if (selectedUnlocked.length > 0 || selectedEdges.length > 0) {
          deleteElements({
            nodes: selectedUnlocked.map((n) => ({ id: n.id })),
            edges: selectedEdges.map((edge) => ({ id: edge.id })),
          })
        }
        return
      }

      if (isModifier && e.key.toLowerCase() === 'v') {
        handlePasteClipboard()
        return
      }

      if (isModifier && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        const selected = getNodes().filter((n) => n.selected)
        if (selected.length === 0) return
        const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(selected, getEdges(), {
          x: 24,
          y: 24,
        })
        setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...clonedNodes])
        if (clonedEdges.length > 0) {
          setEdges((eds) => [...eds.map((edge) => ({ ...edge, selected: false })), ...clonedEdges])
        }
        return
      }

      if (isModifier && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        handleAutoLayout()
        return
      }

      if (isModifier && (e.key === ']' || e.key === '}')) {
        e.preventDefault()
        const selectedIds = new Set(getNodes().filter((n) => n.selected).map((n) => n.id))
        if (selectedIds.size > 0) {
          setNodes((nds) => reorderNodesLayer(nds, selectedIds, e.shiftKey ? 'front' : 'forward'))
        }
        return
      }

      if (isModifier && (e.key === '[' || e.key === '{')) {
        e.preventDefault()
        const selectedIds = new Set(getNodes().filter((n) => n.selected).map((n) => n.id))
        if (selectedIds.size > 0) {
          setNodes((nds) => reorderNodesLayer(nds, selectedIds, e.shiftKey ? 'back' : 'backward'))
        }
        return
      }

      if (!isModifier && e.key === 'Enter') {
        const selectedNodes = getNodes().filter((n) => n.selected)
        const selectedEdges = getEdges().filter((edge) => edge.selected)
        if (
          selectedNodes.length === 1 &&
          selectedEdges.length === 0 &&
          selectedNodes[0].data?.shape !== 'freehand' &&
          !selectedNodes[0].data?.locked
        ) {
          e.preventDefault()
          window.dispatchEvent(
            new CustomEvent('ghost:edit-node-label', { detail: { nodeId: selectedNodes[0].id } })
          )
        } else if (selectedEdges.length === 1 && selectedNodes.length === 0) {
          e.preventDefault()
          window.dispatchEvent(
            new CustomEvent('ghost:edit-edge-label', { detail: { edgeId: selectedEdges[0].id } })
          )
        }
        return
      }

      if (
        !isModifier &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        const selectedIds = new Set(getNodes().filter((n) => n.selected).map((n) => n.id))
        if (selectedIds.size === 0) return
        e.preventDefault()
        const step = e.shiftKey ? 15 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        setNodes((nds) => nudgeSelectedNodes(nds, selectedIds, dx, dy))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isReadOnly,
    activeTool,
    getNodes,
    getEdges,
    setNodes,
    setEdges,
    deleteElements,
    zoomTo,
    fitView,
    handleCopySelection,
    handlePasteClipboard,
    handleAutoLayout,
  ])

  // ——— Mouse down — start shape drag, arrow drag, sweeping eraser, or freehand ———
  const handleMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly || isSpacePanning) return
      if (event.button !== 0) return

      if (activeTool === 'eraser') {
        const startFlow = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        isErasingRef.current = true
        lastEraserFlowRef.current = startFlow
        pendingEraseNodesRef.current.clear()
        pendingEraseEdgesRef.current.clear()
        const hits = findElementsHitBySegment(startFlow, startFlow, getNodes(), getEdges())
        hits.nodeIds.forEach((nid) => pendingEraseNodesRef.current.add(nid))
        hits.edgeIds.forEach((eid) => pendingEraseEdgesRef.current.add(eid))
        setIsErasing(true)
        setEraserTrailScreen([{ x: event.clientX, y: event.clientY }])
        return
      }

      if (activeTool === 'text') return

      if (activeTool === 'arrow') {
        if (event.target instanceof HTMLElement && event.target.closest('.react-flow__handle')) {
          return
        }
        const startFlow = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        const sourceNode = findNodeAtFlowPosition(startFlow)
        if (sourceNode) {
          const next = {
            start: { x: event.clientX, y: event.clientY },
            current: { x: event.clientX, y: event.clientY },
            sourceNodeId: sourceNode.id,
            targetNodeId: null,
          }
          arrowDragRef.current = next
          setArrowDrag(next)
        }
        return
      }

      if (!isCanvasSurfaceTarget(event.target)) return

      if (activeTool === 'freehand') {
        event.preventDefault()
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        isDrawingRef.current = true
        drawPointsRef.current = [position]
        setIsDrawing(true)
        setDrawScreenPoints([{ x: event.clientX, y: event.clientY }])
        return
      }

      if (isShapeTool(activeTool)) {
        const next = {
          start: { x: event.clientX, y: event.clientY },
          current: { x: event.clientX, y: event.clientY },
          shiftKey: event.shiftKey,
        }
        shapeDragRef.current = next
        setShapeDrag(next)
      }
    },
    [isReadOnly, isSpacePanning, activeTool, screenToFlowPosition, findNodeAtFlowPosition, getNodes, getEdges]
  )

  // ——— Node drag handlers (frame children, smart alignment snap lines, drop-over-frame) ———
  const handleNodeDragStart = useCallback(
    (_: React.MouseEvent | MouseEvent | TouchEvent, node: CanvasNodeType) => {
      if (node.data?.shape !== 'frame') {
        frameDragRef.current = null
        return
      }
      const all = getNodes()
      const enclosedIds = findEnclosedNodeIds(node, all)
      if (enclosedIds.length === 0) {
        frameDragRef.current = null
        return
      }
      history.pause()
      const byId = new Map(all.map((n) => [n.id, n]))
      frameDragRef.current = {
        frameId: node.id,
        startFramePos: { ...node.position },
        children: enclosedIds
          .map((cid) => byId.get(cid))
          .filter((child): child is CanvasNodeType => Boolean(child))
          .map((child) => ({ id: child.id, startPos: { ...child.position } })),
      }
    },
    [getNodes, history]
  )

  const handleNodeDrag = useCallback(
    (_: React.MouseEvent | MouseEvent | TouchEvent, node: CanvasNodeType) => {
      const allNodes = getNodes()
      const active = frameDragRef.current

      if (active && active.frameId === node.id) {
        const dx = node.position.x - active.startFramePos.x
        const dy = node.position.y - active.startFramePos.y
        const childStarts = new Map(active.children.map((c) => [c.id, c.startPos]))
        setNodes((nds) =>
          nds.map((n) => {
            const startPos = childStarts.get(n.id)
            if (!startPos) return n
            return { ...n, position: { x: startPos.x + dx, y: startPos.y + dy } }
          })
        )
      }

      if (!settings.snapToGrid) {
        const excludeIds = new Set(active?.frameId === node.id ? active.children.map((c) => c.id) : [])
        const guides = computeAlignmentGuides(node, allNodes, excludeIds, 6)
        setSnapGuides({ vertical: guides.verticalGuide, horizontal: guides.horizontalGuide })
        if (guides.snappedX !== null || guides.snappedY !== null) {
          const snappedPos = {
            x: guides.snappedX ?? node.position.x,
            y: guides.snappedY ?? node.position.y,
          }
          setNodes((nds) =>
            nds.map((n) => (n.id === node.id ? { ...n, position: snappedPos } : n))
          )
        }
      } else {
        setSnapGuides({ vertical: null, horizontal: null })
      }

      const targetFrame = findEnclosingFrame(node, allNodes)
      setDropTargetFrameId(targetFrame?.id ?? null)
    },
    [getNodes, setNodes, settings.snapToGrid]
  )

  const handleNodeDragStop = useCallback(() => {
    if (frameDragRef.current) {
      history.resume()
    }
    frameDragRef.current = null
    setSnapGuides({ vertical: null, horizontal: null })
    setDropTargetFrameId(null)
  }, [history])

  // ——— Double-click empty canvas in Select mode -> quick node with auto-edit ———
  const handleCanvasDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly || isSpacePanning || activeTool !== 'select') return
      if (!isCanvasSurfaceTarget(event.target)) return

      const centerFlow = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      const width = 160
      const height = 76
      const id = createCanvasNodeId('rectangle')
      markNodeForAutoEdit(id)
      const palette = NODE_COLORS[toolDefaults.color] || NODE_COLORS.default

      const newNode: CanvasNodeType = {
        id,
        type: 'canvasNode',
        position: {
          x: Math.round(centerFlow.x - width / 2),
          y: Math.round(centerFlow.y - height / 2),
        },
        style: { width, height },
        selected: true,
        data: {
          label: '',
          shape: 'rectangle',
          color: toolDefaults.color,
          strokeColor: palette.stroke,
          fillStyle: toolDefaults.fillStyle,
          borderStyle: toolDefaults.borderStyle,
          strokeWidth: toolDefaults.strokeWidth,
          roughness: toolDefaults.roughness,
          roundness: toolDefaults.roundness,
          fontSize: toolDefaults.fontSize,
          textAlign: toolDefaults.textAlign,
          opacity: toolDefaults.opacity,
          seed: hashNodeSeed(id),
        },
      }
      setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), newNode])
    },
    [isReadOnly, isSpacePanning, activeTool, screenToFlowPosition, toolDefaults, setNodes]
  )

  // ——— Canvas click — place text node ———
  const handleCanvasClick = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly || isSpacePanning) return
      if (!isCanvasSurfaceTarget(event.target)) return

      if (activeTool === 'text') {
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        const id = createCanvasNodeId('text')
        markNodeForAutoEdit(id)
        const activeColor = NODE_COLORS[toolDefaults.color]?.text || 'var(--text-primary)'
        const newNode: CanvasNodeType = {
          id,
          type: 'textNode',
          position,
          style: { width: 160 },
          data: {
            label: '',
            shape: 'text',
            color: toolDefaults.color,
            strokeColor: toolDefaults.color === 'default' ? 'var(--text-primary)' : activeColor,
            fontSize: toolDefaults.fontSize,
            textAlign: toolDefaults.textAlign,
            opacity: toolDefaults.opacity,
          },
        }
        setNodes((nds) => [...nds, newNode])
        if (!toolLocked) setTool('select')
      }
    },
    [isReadOnly, isSpacePanning, activeTool, screenToFlowPosition, setNodes, setTool, toolLocked, toolDefaults]
  )

  // ——— Node click: eraser delete OR optional auto-pan on select ———
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: CanvasNodeType) => {
      if (!isReadOnly && activeTool === 'eraser') {
        if (node.data.locked) return
        deleteElements({ nodes: [{ id: node.id }] })
        return
      }
      if (settings.autoPanOnSelect && activeTool === 'select') {
        const dim = getNodeDimensions(node)
        setCenter(
          node.position.x + dim.width / 2,
          node.position.y + dim.height / 2,
          { zoom, duration: 280 }
        )
      }
    },
    [isReadOnly, activeTool, deleteElements, settings.autoPanOnSelect, setCenter, zoom]
  )

  const handleEdgeClick = useCallback(
    (_: React.MouseEvent, edge: CanvasEdgeType) => {
      if (isReadOnly || activeTool !== 'eraser') return
      deleteElements({ edges: [{ id: edge.id }] })
    },
    [isReadOnly, activeTool, deleteElements]
  )

  const handleEdgeDoubleClick = useCallback(
    (_: React.MouseEvent, edge: CanvasEdgeType) => {
      if (isReadOnly) return
      window.dispatchEvent(new CustomEvent('ghost:edit-edge-label', { detail: { edgeId: edge.id } }))
    },
    [isReadOnly]
  )

  // Deletion handler for the context menu (deletes from shared storage)
  const handleDeleteSelection = useCallback(
    (nodeIds: string[], edgeIds: string[]) => {
      deleteElements({
        nodes: nodeIds.map((id) => ({ id })),
        edges: edgeIds.map((id) => ({ id })),
      })
    },
    [deleteElements]
  )

  // ——— Right-click context menu ———
  const handleContextMenu = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return
      // Only fire for pane-originated events — node/edge context menus handle
      // their own events and stop propagation
      if (!isCanvasSurfaceTarget(event.target)) return
      event.preventDefault()
      setContextMenu({ x: event.clientX, y: event.clientY })
    },
    [isReadOnly]
  )

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: CanvasNodeType) => {
      if (isReadOnly) return
      event.preventDefault()
      // Keep the pane handler from overwriting the menu state
      event.stopPropagation()
      if (!node.selected) {
        setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === node.id })))
        setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)))
      }
      setContextMenu({ x: event.clientX, y: event.clientY, nodeId: node.id })
    },
    [isReadOnly, setNodes, setEdges]
  )

  const handleEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: CanvasEdgeType) => {
      if (isReadOnly) return
      event.preventDefault()
      // Keep the pane handler from overwriting the menu state
      event.stopPropagation()
      if (!edge.selected) {
        setEdges((eds) => eds.map((e) => ({ ...e, selected: e.id === edge.id })))
        setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)))
      }
      setContextMenu({ x: event.clientX, y: event.clientY, edgeId: edge.id })
    },
    [isReadOnly, setNodes, setEdges]
  )

  // ——— Autosave ———
  const { saveStatus, lastSavedAt, saveNow } = useCanvasAutosave({
    projectId,
    roomId,
    nodes,
    edges,
    debounceMs: 2500,
    enabled: !isReadOnly,
  })

  const { setSaveStatus, setLastSavedAt, registerSaveHandler } = useSaveContext()

  useEffect(() => {
    setSaveStatus(saveStatus)
  }, [saveStatus, setSaveStatus])
  useEffect(() => {
    setLastSavedAt(lastSavedAt)
  }, [lastSavedAt, setLastSavedAt])
  useEffect(() => {
    registerSaveHandler(saveNow)
  }, [registerSaveHandler, saveNow])

  // ——— Rehydrate saved canvas ———
  const loadSavedState = useLiveblocksMutation(
    ({ storage }, savedData: { nodes: SerializedCanvasNode[]; edges: SerializedCanvasEdge[] }) => {
      // The room storage is untyped (no schema), so narrow the flow object to
      // its known shape.
      const flow = storage.get('flow') as
        | LiveObject<{ nodes: FlowNodesMap; edges: FlowEdgesMap }>
        | undefined
      if (!flow) {
        const nodesMap: FlowNodesMap = new LiveMap()
        const edgesMap: FlowEdgesMap = new LiveMap()
        savedData.nodes.forEach((n) => {
          nodesMap.set(
            n.id,
            new LiveObject<LsonObject>({
              id: n.id,
              type: n.type || 'canvasNode',
              position: toJsonObject(n.position),
              data: new LiveObject<LsonObject>(toJsonObject(n.data)),
              ...(n.style ? { style: toJsonObject(n.style) } : {}),
              ...(typeof n.zIndex === 'number' ? { zIndex: n.zIndex } : {}),
              ...(typeof n.width === 'number' ? { width: n.width } : {}),
              ...(typeof n.height === 'number' ? { height: n.height } : {}),
            })
          )
        })
        savedData.edges.forEach((e) => {
          edgesMap.set(
            e.id,
            new LiveObject<LsonObject>({
              id: e.id,
              source: e.source,
              target: e.target,
              sourceHandle: e.sourceHandle ?? null,
              targetHandle: e.targetHandle ?? null,
              type: e.type || 'canvasEdge',
              ...(e.markerEnd ? { markerEnd: toJsonObject(e.markerEnd as object) } : {}),
              data: new LiveObject<LsonObject>(toJsonObject(e.data)),
            })
          )
        })
        storage.set(
          'flow',
          new LiveObject<{ nodes: FlowNodesMap; edges: FlowEdgesMap }>({
            nodes: nodesMap,
            edges: edgesMap,
          })
        )
        return
      }

      const nodesMap = flow.get('nodes')
      const edgesMap = flow.get('edges')

      // Re-check emptiness right before wiping: a collaborator may have
      // populated the room while the snapshot was being fetched.
      const roomStillEmpty =
        (!nodesMap || nodesMap.size === 0) && (!edgesMap || edgesMap.size === 0)
      if (!roomStillEmpty) return

      if (nodesMap) {
        for (const key of Array.from(nodesMap.keys())) nodesMap.delete(key)
        for (const node of savedData.nodes) {
          nodesMap.set(
            node.id,
            new LiveObject<LsonObject>({
              id: node.id,
              type: node.type || 'canvasNode',
              position: toJsonObject(node.position),
              data: new LiveObject<LsonObject>(toJsonObject(node.data)),
              ...(node.style ? { style: toJsonObject(node.style) } : {}),
              ...(typeof node.zIndex === 'number' ? { zIndex: node.zIndex } : {}),
              ...(typeof node.width === 'number' ? { width: node.width } : {}),
              ...(typeof node.height === 'number' ? { height: node.height } : {}),
            })
          )
        }
      }

      if (edgesMap) {
        for (const key of Array.from(edgesMap.keys())) edgesMap.delete(key)
        for (const edge of savedData.edges) {
          edgesMap.set(
            edge.id,
            new LiveObject<LsonObject>({
              id: edge.id,
              source: edge.source,
              target: edge.target,
              sourceHandle: edge.sourceHandle ?? null,
              targetHandle: edge.targetHandle ?? null,
              type: edge.type || 'canvasEdge',
              ...(edge.markerEnd ? { markerEnd: toJsonObject(edge.markerEnd as object) } : {}),
              data: new LiveObject<LsonObject>(toJsonObject(edge.data)),
            })
          )
        }
      }
    },
    []
  )

  const projectDoc = useQuery(api.projects.getByRoomId, roomId ? { roomId } : 'skip')
  const canvasBlobUrl = useQuery(
    api.projects.getCanvasUrl,
    projectId ? { projectId: projectId as Id<'projects'> } : 'skip'
  )
  const templateSlug = (projectDoc as { templateSlug?: string } | null | undefined)?.templateSlug
  const templateDoc = useQuery(
    api.templates.getBySlug,
    templateSlug && canvasBlobUrl === null ? { slug: templateSlug } : 'skip'
  )
  const hasAttemptedHydration = useRef(false)

  useEffect(() => {
    if (!nodes || !edges || hasAttemptedHydration.current) return
    // Read-only sessions must never write to storage: Liveblocks rejects the
    // mutation and the canvas would stay blank for view-only guests.
    if (isReadOnly) {
      hasAttemptedHydration.current = true
      return
    }
    const isRoomEmpty = nodes.length === 0 && edges.length === 0

    if (!isRoomEmpty) {
      hasAttemptedHydration.current = true
      return
    }

    if (canvasBlobUrl) {
      hasAttemptedHydration.current = true
      ;(async () => {
        try {
          const fetchUrl = canvasBlobUrl.startsWith('data:')
            ? canvasBlobUrl
            : `/api/canvas/save?projectId=${encodeURIComponent(projectId)}`
          const res = await fetch(fetchUrl)
          if (res.ok) {
            const payload: unknown = await res.json()
            const source = payload !== null && typeof payload === 'object' && 'canvas' in payload
              ? (payload as { canvas: unknown }).canvas
              : payload
            const canvasData = parseCanvasSnapshot(source)
            if (canvasData && canvasData.nodes.length > 0) {
              loadSavedState(canvasData)
              setTimeout(() => fitView({ duration: 400, padding: 0.2 }), 150)
            }
          }
        } catch (err) {
          console.warn('Could not load saved canvas from blob URL', err)
        }
      })()
      return
    }

    if (canvasBlobUrl === null && templateDoc && templateDoc.nodes?.length > 0) {
      hasAttemptedHydration.current = true
      const parsed = parseCanvasSnapshot(templateDoc)
      if (parsed) {
        loadSavedState(parsed)
        setTimeout(() => fitView({ duration: 400, padding: 0.2 }), 150)
      }
    }
  }, [
    nodes,
    edges,
    projectId,
    canvasBlobUrl,
    templateDoc,
    loadSavedState,
    fitView,
    isReadOnly,
  ])

  const effectiveTool = isSpacePanning ? 'hand' : activeTool

  // Locked nodes can neither be dragged nor deleted; unlocked nodes explicitly
  // restore draggable/deletable state so unlocking immediately re-enables dragging
  // even if false flags were reconciled into React Flow's store while locked.
  const interactiveNodes = useMemo(
    () =>
      (nodes ?? []).map((node) =>
        node.data.locked
          ? { ...node, draggable: false, deletable: false }
          : {
              ...node,
              draggable: !isReadOnly && effectiveTool === 'select',
              deletable: !isReadOnly,
            }
      ),
    [nodes, isReadOnly, effectiveTool]
  )

  if (!nodes || !edges) {
    return (
      <div className="h-full w-full bg-base flex items-center justify-center text-text-secondary">
        <div className="flex flex-col items-center gap-2 select-none">
          <GhostConnecting size={140} theme="dark" />
          <p className="text-sm">Loading canvas...</p>
        </div>
      </div>
    )
  }

  // Determine fallback native cursor based on active tool (used when custom cursor is inactive)
  const cursorClass =
    effectiveTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : effectiveTool === 'eraser' ||
          effectiveTool === 'arrow' ||
          effectiveTool === 'freehand' ||
          isShapeTool(effectiveTool)
        ? 'cursor-crosshair'
        : effectiveTool === 'text'
          ? 'cursor-text'
          : 'cursor-default'

  const themeBgClass =
    settings.canvasTheme === 'blueprint'
      ? 'bg-bg-shell'
      : settings.canvasTheme === 'midnight'
        ? 'bg-bg-shell-deep'
        : 'bg-base'

  return (
    <div
      data-canvas-surface="true"
      data-canvas-tool={effectiveTool}
      className={`h-full w-full ${themeBgClass} relative overflow-hidden ${cursorClass}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onClick={handleCanvasClick}
      onDoubleClick={handleCanvasDoubleClick}
      onContextMenu={handleContextMenu}
    >
      <ReactFlow
        nodes={interactiveNodes}
        edges={edges}
        onNodesChange={isReadOnly ? undefined : onNodesChange}
        onEdgesChange={isReadOnly ? undefined : onEdgesChange}
        onConnect={isReadOnly ? undefined : handleConnect}
        onReconnect={isReadOnly ? undefined : handleReconnect}
        edgesReconnectable={!isReadOnly && (effectiveTool === 'select' || effectiveTool === 'arrow')}
        onDelete={isReadOnly ? undefined : onDelete}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onEdgeDoubleClick={handleEdgeDoubleClick}
        onNodeDragStart={isReadOnly ? undefined : handleNodeDragStart}
        onNodeDrag={isReadOnly ? undefined : handleNodeDrag}
        onNodeDragStop={isReadOnly ? undefined : handleNodeDragStop}
        onNodeContextMenu={handleNodeContextMenu}
        onEdgeContextMenu={handleEdgeContextMenu}
        nodesDraggable={!isReadOnly && effectiveTool === 'select'}
        nodesConnectable={!isReadOnly && activeTool === 'arrow'}
        elementsSelectable={effectiveTool === 'select'}
        selectionOnDrag={!isReadOnly && effectiveTool === 'select'}
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
        panOnScroll={true}
        panOnDrag={isReadOnly || effectiveTool === 'hand' ? true : [1, 2]}
        deleteKeyCode={isReadOnly ? null : ['Backspace', 'Delete']}
        onlyRenderVisibleElements={!isExporting}
        minZoom={0.05}
        maxZoom={2}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{
          type: 'canvasEdge',
          markerEnd: { type: MarkerType.ArrowClosed },
        }}
        snapToGrid={settings.snapToGrid}
        snapGrid={[15, 15]}
        fitView
      >
        {settings.gridStyle !== 'none' && (
          <Background
            color="var(--border-subtle)"
            gap={20}
            variant={BACKGROUND_VARIANTS[settings.gridStyle]}
          />
        )}
        {settings.showMinimap && (
          <MiniMap
            pannable
            zoomable
            className="!bg-[#0d1117]/95 border border-white/[0.09] rounded-xl overflow-hidden shadow-2xl !bottom-12 !right-4"
            style={{ backgroundColor: '#0d1117' }}
            bgColor="#0d1117"
            maskColor="rgba(5, 8, 12, 0.78)"
            maskStrokeColor="rgba(0, 200, 212, 0.4)"
            maskStrokeWidth={1}
            nodeColor={(n) =>
              n.data?.shape === 'frame' ? 'rgba(0, 200, 212, 0.14)' : 'var(--accent-primary)'
            }
            nodeStrokeColor="rgba(255, 255, 255, 0.16)"
          />
        )}
      </ReactFlow>

      <CollaboratorSelections />
      <LiveCursors />
      <PresenceAvatars />

      <CanvasControlBar
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitView={handleFitView}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        isReadOnly={isReadOnly}
        projectName={projectDoc?.name}
        onAutoLayout={handleAutoLayout}
      />

      {/* Top-center Excalidraw tool dock */}
      <CanvasToolbar />

      {/* Empty canvas hint */}
      {nodes.length === 0 && edges.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6 select-none">
          <GhostEmptyCanvas size={160} theme="dark" className="mb-2 opacity-90" />
          <p className="text-xs font-medium text-text-secondary">
            {isReadOnly
              ? 'Nothing has been mapped on this canvas yet.'
              : 'Pick a tool above or ask Ghost AI on the right to start mapping.'}
          </p>
        </div>
      )}

      {/* Top-left floating Excalidraw Inspector */}
      <PropertiesPanel />

      {/* Excalidraw shortcuts help dialog */}
      <ShortcutsDialog />

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onDeleteSelection={handleDeleteSelection}
          onCopySelection={handleCopySelection}
          onPasteAtPosition={handlePasteClipboard}
          onAutoLayout={handleAutoLayout}
          hasClipboard={hasClipboard}
        />
      )}

      {/* Smooth freehand in-progress SVG overlay */}
      {activeTool === 'freehand' && isDrawing && drawScreenPoints.length > 1 && (
        <svg className="fixed inset-0 w-full h-full pointer-events-none z-50">
          <path
            d={buildSmoothFreehandPath(drawScreenPoints)}
            fill="none"
            stroke={NODE_COLORS[toolDefaults.color]?.stroke || 'var(--text-primary)'}
            strokeWidth={Math.max(1, toolDefaults.strokeWidth * zoom)}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.85}
          />
        </svg>
      )}

      {/* Smart alignment snap guides & drop-over-frame highlight (flow-projected) */}
      {(snapGuides.vertical || snapGuides.horizontal || dropTargetFrameId || (arrowDrag && activeTool === 'arrow')) && (
        <svg className="pointer-events-none absolute inset-0 w-full h-full z-30 overflow-hidden">
          {snapGuides.vertical && (
            <line
              x1={snapGuides.vertical.x * zoom + viewportX}
              y1={snapGuides.vertical.y1 * zoom + viewportY}
              x2={snapGuides.vertical.x * zoom + viewportX}
              y2={snapGuides.vertical.y2 * zoom + viewportY}
              stroke="#00c8d4"
              strokeWidth={1}
              strokeDasharray="4 3"
              opacity={0.85}
            />
          )}
          {snapGuides.horizontal && (
            <line
              x1={snapGuides.horizontal.x1 * zoom + viewportX}
              y1={snapGuides.horizontal.y * zoom + viewportY}
              x2={snapGuides.horizontal.x2 * zoom + viewportX}
              y2={snapGuides.horizontal.y * zoom + viewportY}
              stroke="#00c8d4"
              strokeWidth={1}
              strokeDasharray="4 3"
              opacity={0.85}
            />
          )}
          {dropTargetFrameId &&
            (() => {
              const frame = getNode(dropTargetFrameId)
              if (!frame) return null
              const dim = getNodeDimensions(frame)
              return (
                <rect
                  x={frame.position.x * zoom + viewportX - 4}
                  y={frame.position.y * zoom + viewportY - 4}
                  width={dim.width * zoom + 8}
                  height={dim.height * zoom + 8}
                  rx={8}
                  fill="rgba(0, 200, 212, 0.05)"
                  stroke="#00c8d4"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              )
            })()}
          {arrowDrag &&
            activeTool === 'arrow' &&
            [arrowDrag.sourceNodeId, arrowDrag.targetNodeId]
              .filter((nid): nid is string => Boolean(nid))
              .map((nid) => {
                const target = getNode(nid)
                if (!target) return null
                const dim = getNodeDimensions(target)
                const isDest = nid === arrowDrag.targetNodeId
                return (
                  <rect
                    key={nid}
                    x={target.position.x * zoom + viewportX - 4}
                    y={target.position.y * zoom + viewportY - 4}
                    width={dim.width * zoom + 8}
                    height={dim.height * zoom + 8}
                    rx={10}
                    fill={isDest ? 'rgba(0, 200, 212, 0.08)' : 'none'}
                    stroke="#00c8d4"
                    strokeWidth={isDest ? 2 : 1.5}
                    opacity={isDest ? 0.95 : 0.65}
                  />
                )
              })}
        </svg>
      )}

      {/* Sweeping eraser brush trail */}
      {isErasing && activeTool === 'eraser' && eraserTrailScreen.length > 1 && (
        <svg className="fixed inset-0 w-full h-full pointer-events-none z-50">
          <path
            d={buildSmoothFreehandPath(eraserTrailScreen)}
            fill="none"
            stroke="#ff4d4f"
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.55}
          />
        </svg>
      )}

      {/* Arrow drag-to-connect live preview */}
      {arrowDrag && activeTool === 'arrow' && (
        <svg className="fixed inset-0 w-full h-full pointer-events-none z-50">
          <defs>
            <marker
              id="ghost-arrow-preview"
              markerWidth="10"
              markerHeight="7"
              refX="8"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#00c8d4" />
            </marker>
          </defs>
          <line
            x1={arrowDrag.start.x}
            y1={arrowDrag.start.y}
            x2={arrowDrag.current.x}
            y2={arrowDrag.current.y}
            stroke="#00c8d4"
            strokeWidth={2}
            strokeDasharray="6 4"
            markerEnd="url(#ghost-arrow-preview)"
          />
        </svg>
      )}

      {/* Shape / Frame drag-to-place live preview */}
      {shapeDrag &&
        isShapeTool(activeTool) &&
        (() => {
          let endX = shapeDrag.current.x
          let endY = shapeDrag.current.y
          if (shapeDrag.shiftKey) {
            const size = Math.max(
              Math.abs(endX - shapeDrag.start.x),
              Math.abs(endY - shapeDrag.start.y)
            )
            endX = shapeDrag.start.x + Math.sign(endX - shapeDrag.start.x || 1) * size
            endY = shapeDrag.start.y + Math.sign(endY - shapeDrag.start.y || 1) * size
          }
          const x = Math.min(shapeDrag.start.x, endX)
          const y = Math.min(shapeDrag.start.y, endY)
          const w = Math.abs(endX - shapeDrag.start.x)
          const h = Math.abs(endY - shapeDrag.start.y)
          if (w < 4 && h < 4) return null
          const isRound = activeTool === 'circle' || activeTool === 'pill'
          return (
            <div
              className={`fixed pointer-events-none z-50 border-2 border-accent-primary/80 bg-accent-primary/10 ${
                activeTool === 'frame' ? 'border-dashed rounded-none' : isRound ? 'rounded-full' : 'rounded-lg'
              }`}
              style={{ left: x, top: y, width: w, height: h }}
            />
          )
        })()}
    </div>
  )
}

export function Canvas({
  projectId: propProjectId,
  isReadOnly: propIsReadOnly,
}: {
  projectId?: string
  isReadOnly?: boolean
}) {
  const params = useParams()
  const roomId = (Array.isArray(params?.roomId) ? params?.roomId[0] : params?.roomId) as string
  const project = useQuery(api.projects.getByRoomId, { roomId: roomId ?? '' })
  const projectId = propProjectId || (project?._id as string)
  const isReadOnly = propIsReadOnly ?? Boolean((project as { isReadOnly?: boolean } | null)?.isReadOnly)

  return (
    <CanvasContextProvider isReadOnly={isReadOnly}>
      <CanvasToolProvider isReadOnly={isReadOnly}>
        <div className="h-full w-full">
          <CanvasInner projectId={projectId} />
        </div>
      </CanvasToolProvider>
    </CanvasContextProvider>
  )
}
