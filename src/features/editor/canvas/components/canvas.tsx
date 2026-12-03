'use client'

import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import {
  ReactFlow,
  Background,
  MiniMap,
  useReactFlow,
  MarkerType,
  BackgroundVariant,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useLiveblocksFlow } from '@liveblocks/react-flow'
import {
  useMutation as useLiveblocksMutation,
  useUndo,
  useRedo,
  useCanUndo,
  useCanRedo,
  useUpdateMyPresence,
} from '@liveblocks/react'
import { LiveObject, LiveMap, type Json, type JsonObject, type LsonObject } from '@liveblocks/client'
import { CanvasNode } from './nodes/canvas-node'
import { TextNode } from './nodes/text-node'
import { FreehandNode } from './nodes/freehand-node'
import { CanvasEdge } from './edges/canvas-edge'
import { CanvasToolbar } from './toolbar'
import { CanvasControlBar } from './canvas-control-bar'
import { PresenceAvatars } from './presence-avatars'
import { LiveCursors } from './live-cursors'
import { CanvasContextProvider, useCanvasContext } from '../context/canvas-context'
import { CanvasToolProvider, useCanvasTool } from '../context/canvas-tool-context'
import { PropertiesPanel } from './properties-panel'
import { ContextMenu, ContextMenuState } from './context-menu'
import { GhostConnecting, GhostEmptyCanvas } from '@/components/illustrations'
import { useKeyboardShortcuts } from '@/features/editor/canvas/hooks/use-keyboard-shortcuts'
import { useCanvasAutosave } from '@/features/editor/canvas/hooks/use-canvas-autosave'
import { useAppSettings } from '@/hooks/use-app-settings'
import { useSaveContext } from '../context/save-context'
import {
  CanvasNode as CanvasNodeType,
  CanvasEdge as CanvasEdgeType,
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
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'
import { useParams } from 'next/navigation'

const nodeTypes = {
  canvasNode: CanvasNode,
  textNode: TextNode,
  freehandNode: FreehandNode,
}

const edgeTypes = {
  canvasEdge: CanvasEdge,
}

// Map tool name -> ReactFlow interaction mode
const SHAPE_TOOLS = ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon'] as const
type ShapeTool = (typeof SHAPE_TOOLS)[number]

function isShapeTool(tool: CanvasTool): tool is ShapeTool {
  return (SHAPE_TOOLS as readonly string[]).includes(tool)
}

function getDefaultNodeSize(shape: NodeShape): { width: number; height: number } {
  if (shape === 'circle') return { width: 80, height: 80 }
  if (shape === 'diamond') return { width: 120, height: 90 }
  return { width: 150, height: 70 }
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
  const { activeTool, setTool } = useCanvasTool()
  const { settings } = useAppSettings()

  const { nodes, edges, onNodesChange, onEdgesChange, onConnect, onDelete } =
    useLiveblocksFlow<CanvasNodeType, CanvasEdgeType>()

  const {
    screenToFlowPosition,
    zoomIn,
    zoomOut,
    fitView,
    getNodes,
    deleteElements,
    setNodes,
  } = useReactFlow<CanvasNodeType, CanvasEdgeType>()

  const undo = useUndo()
  const redo = useRedo()
  const canUndo = useCanUndo()
  const canRedo = useCanRedo()
  const updateMyPresence = useUpdateMyPresence()

  // ——— Freehand drawing state (refs are the source of truth while the
  // gesture is active; state only drives the live preview) ———
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawScreenPoints, setDrawScreenPoints] = useState<{ x: number; y: number }[]>([])
  const isDrawingRef = useRef(false)
  const drawPointsRef = useRef<{ x: number; y: number }[]>([])

  // ——— Drag-to-place shape state ———
  const [shapeDrag, setShapeDrag] = useState<{
    start: { x: number; y: number }
    current: { x: number; y: number }
  } | null>(null)
  const shapeDragRef = useRef<{
    start: { x: number; y: number }
    current: { x: number; y: number }
  } | null>(null)

  // ——— Context menu state ———
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  // ——— Clipboard state ———
  const clipboardRef = useRef<CanvasNodeType[]>([])

  const handleZoomIn = useCallback(() => zoomIn({ duration: 300 }), [zoomIn])
  const handleZoomOut = useCallback(() => zoomOut({ duration: 300 }), [zoomOut])
  const handleFitView = useCallback(() => fitView({ duration: 300 }), [fitView])

  // ——— Finish freehand drawing (B2: path is relative to the node origin) ———
  const finishFreehand = useCallback(() => {
    isDrawingRef.current = false
    setIsDrawing(false)
    setDrawScreenPoints([])
    const points = drawPointsRef.current
    drawPointsRef.current = []
    if (points.length < 2) return

    // Calculate bounding box
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const maxX = Math.max(...xs)
    const maxY = Math.max(...ys)
    const w = Math.max(maxX - minX, 20)
    const h = Math.max(maxY - minY, 20)

    // Build SVG path relative to the node origin — the node is positioned at
    // the bbox min, so every point must be offset by (minX, minY) or the
    // stroke renders displaced by exactly that amount.
    const pathData = points.reduce((path, pt, i) => {
      const x = pt.x - minX
      const y = pt.y - minY
      return i === 0 ? `M ${x} ${y}` : `${path} L ${x} ${y}`
    }, '')

    const newNode: CanvasNodeType = {
      id: createCanvasNodeId('freehand'),
      type: 'freehandNode',
      position: { x: minX, y: minY },
      style: { width: w, height: h },
      data: {
        label: '',
        shape: 'freehand',
        color: 'default',
        pathData,
        strokeColor: 'var(--text-primary)',
        strokeWidth: 2,
      },
    }
    setNodes((nds) => [...nds, newNode])
    setTool('select')
  }, [setNodes, setTool])

  // ——— Finish shape drag-to-place ———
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
      // Click with no drag — use default size
      const defaults = getDefaultNodeSize(shape)
      width = defaults.width
      height = defaults.height
      position = screenToFlowPosition({
        x: drag.start.x - width / 2,
        y: drag.start.y - height / 2,
      })
    } else {
      // Use drag bounds
      const startFlow = screenToFlowPosition({ x: drag.start.x, y: drag.start.y })
      const endFlow = screenToFlowPosition({ x: drag.current.x, y: drag.current.y })
      position = {
        x: Math.min(startFlow.x, endFlow.x),
        y: Math.min(startFlow.y, endFlow.y),
      }
      width = Math.abs(endFlow.x - startFlow.x) || 150
      height = Math.abs(endFlow.y - startFlow.y) || 70
    }

    const newNode: CanvasNodeType = {
      id: createCanvasNodeId(shape),
      type: 'canvasNode',
      position,
      style: { width, height },
      data: { label: '', shape, color: 'default' },
    }
    setNodes((nds) => [...nds, newNode])
    setTool('select')
  }, [activeTool, screenToFlowPosition, setNodes, setTool])

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      updateMyPresence({ cursor: position })

      if (isDrawingRef.current) {
        // The button was released outside the canvas — finish the gesture
        if (event.buttons === 0) {
          finishFreehand()
          return
        }
        drawPointsRef.current = [...drawPointsRef.current, position]
        setDrawScreenPoints((pts) => [...pts, { x: event.clientX, y: event.clientY }])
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
        }
        shapeDragRef.current = next
        setShapeDrag(next)
      }
    },
    [screenToFlowPosition, updateMyPresence, activeTool, finishFreehand, finishShapeDrag]
  )

  // ——— Always clear the cursor presence when the pointer leaves the canvas ———
  const handleMouseLeave = useCallback(() => {
    updateMyPresence({ cursor: null })
  }, [updateMyPresence])

  // ——— Window-level mouseup fallback so gestures finish (or the move handler
  // notices a released button) even when the pointer is released outside the
  // canvas ———
  const shapeDragActive = shapeDrag !== null
  useEffect(() => {
    if (isReadOnly || (!isDrawing && !shapeDragActive)) return
    const handleGestureEnd = () => {
      if (isDrawingRef.current) {
        finishFreehand()
      } else if (shapeDragRef.current) {
        finishShapeDrag()
      }
    }
    window.addEventListener('mouseup', handleGestureEnd)
    window.addEventListener('pointerup', handleGestureEnd)
    return () => {
      window.removeEventListener('mouseup', handleGestureEnd)
      window.removeEventListener('pointerup', handleGestureEnd)
    }
  }, [isReadOnly, isDrawing, shapeDragActive, finishFreehand, finishShapeDrag])

  // ——— Keyboard shortcuts ———
  useKeyboardShortcuts({
    zoomIn: handleZoomIn,
    zoomOut: handleZoomOut,
    undo: isReadOnly ? () => {} : undo,
    redo: isReadOnly ? () => {} : redo,
    canUndo: !isReadOnly && canUndo,
    canRedo: !isReadOnly && canRedo,
  })

  // Copy / Paste / Duplicate shortcuts
  useEffect(() => {
    if (isReadOnly) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return

      const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.userAgent)
      const isModifier = isMac ? e.metaKey : e.ctrlKey

      if (isModifier && e.key.toLowerCase() === 'c') {
        const selected = getNodes().filter((n) => n.selected)
        clipboardRef.current = selected
      }

      if (isModifier && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current.length === 0) return
        const offset = 24
        const pasted = clipboardRef.current.map((n) => ({
          ...n,
          id: createCanvasNodeId(n.data?.shape || 'node'),
          position: { x: n.position.x + offset, y: n.position.y + offset },
          selected: true,
          data: { ...n.data },
        }))
        setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...pasted])
      }

      if (isModifier && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        const selected = getNodes().filter((n) => n.selected)
        if (selected.length === 0) return
        const duplicated = selected.map((n) => ({
          ...n,
          id: createCanvasNodeId(n.data?.shape || 'node'),
          position: { x: n.position.x + 20, y: n.position.y + 20 },
          selected: true,
          data: { ...n.data },
        }))
        setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...duplicated])
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isReadOnly, getNodes, setNodes])

  // ——— Mouse down — start shape drag or freehand ———
  const handleMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return
      if (event.button !== 0) return

      // Eraser handled via node click
      if (activeTool === 'eraser') return

      // Text — place on click (not drag)
      if (activeTool === 'text') return

      // Only start a gesture on the canvas surface itself (pane or grid
      // background), never on floating UI rendered inside the wrapper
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
        }
        shapeDragRef.current = next
        setShapeDrag(next)
      }
    },
    [isReadOnly, activeTool, screenToFlowPosition]
  )

  // ——— Canvas click — place text node ———
  const handleCanvasClick = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return
      // Only fire when clicking directly on the canvas background (pane)
      if (!isCanvasSurfaceTarget(event.target)) return

      if (activeTool === 'text') {
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        const id = createCanvasNodeId('text')
        markNodeForAutoEdit(id)
        const newNode: CanvasNodeType = {
          id,
          type: 'textNode',
          position,
          style: { width: 160 },
          data: { label: '', shape: 'text', color: 'default' },
        }
        setNodes((nds) => [...nds, newNode])
        setTool('select')
      }
    },
    [isReadOnly, activeTool, screenToFlowPosition, setNodes, setTool]
  )

  // ——— Eraser — delete on node/edge click (deletes from shared storage) ———
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: CanvasNodeType) => {
      if (isReadOnly || activeTool !== 'eraser') return
      if (node.data.locked) return
      deleteElements({ nodes: [{ id: node.id }] })
    },
    [isReadOnly, activeTool, deleteElements]
  )

  const handleEdgeClick = useCallback(
    (_: React.MouseEvent, edge: CanvasEdgeType) => {
      if (isReadOnly || activeTool !== 'eraser') return
      deleteElements({ edges: [{ id: edge.id }] })
    },
    [isReadOnly, activeTool, deleteElements]
  )

  // Deletion handlers for the context menu (deletes from shared storage)
  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      deleteElements({ nodes: [{ id: nodeId }] })
    },
    [deleteElements]
  )

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      deleteElements({ edges: [{ id: edgeId }] })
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
      setContextMenu({ x: event.clientX, y: event.clientY, nodeId: node.id })
    },
    [isReadOnly]
  )

  const handleEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: CanvasEdgeType) => {
      if (isReadOnly) return
      event.preventDefault()
      // Keep the pane handler from overwriting the menu state
      event.stopPropagation()
      setContextMenu({ x: event.clientX, y: event.clientY, edgeId: edge.id })
    },
    [isReadOnly]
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

  // Locked nodes can neither be dragged nor deleted (memoized so the mapping
  // only runs when the shared node list actually changes)
  const interactiveNodes = useMemo(
    () =>
      (nodes ?? []).map((node) =>
        node.data.locked ? { ...node, draggable: false, deletable: false } : node
      ),
    [nodes]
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
    activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'eraser' || activeTool === 'arrow' || activeTool === 'freehand' || isShapeTool(activeTool)
        ? 'cursor-crosshair'
        : activeTool === 'text'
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
      data-canvas-tool={activeTool}
      className={`h-full w-full ${themeBgClass} relative overflow-hidden ${cursorClass}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onClick={handleCanvasClick}
      onContextMenu={handleContextMenu}
    >
      <ReactFlow
        nodes={interactiveNodes}
        edges={edges}
        onNodesChange={isReadOnly ? undefined : onNodesChange}
        onEdgesChange={isReadOnly ? undefined : onEdgesChange}
        onConnect={isReadOnly ? undefined : onConnect}
        onDelete={isReadOnly ? undefined : onDelete}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onNodeContextMenu={handleNodeContextMenu}
        onEdgeContextMenu={handleEdgeContextMenu}
        nodesDraggable={!isReadOnly && activeTool === 'select'}
        nodesConnectable={!isReadOnly && (activeTool === 'select' || activeTool === 'arrow')}
        elementsSelectable={activeTool === 'select'}
        panOnDrag={activeTool === 'hand' || activeTool === 'select'}
        deleteKeyCode={isReadOnly ? null : ['Backspace', 'Delete']}
        onlyRenderVisibleElements={true}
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
            className="!bg-bg-surface border border-border-default rounded-xl overflow-hidden shadow-xl"
            style={{ backgroundColor: '#121821' }}
            bgColor="#121821"
            maskColor="rgba(11, 16, 22, 0.78)"
            maskStrokeColor="rgba(0, 200, 212, 0.35)"
            maskStrokeWidth={1}
            nodeColor="var(--accent-primary)"
            nodeStrokeColor="rgba(255, 255, 255, 0.16)"
          />
        )}
      </ReactFlow>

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
      />

      {/* Left toolbar (read-only users get select/pan tools only) */}
      <CanvasToolbar />

      {/* Empty canvas hint */}
      {nodes.length === 0 && edges.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6 select-none">
          <GhostEmptyCanvas size={160} theme="dark" className="mb-2 opacity-90" />
          <p className="text-xs font-medium text-text-secondary">
            {isReadOnly
              ? 'Nothing has been mapped on this canvas yet.'
              : 'Pick a shape on the left or ask Ghost AI on the right to start mapping.'}
          </p>
        </div>
      )}

      {/* Floating properties panel */}
      <PropertiesPanel />

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onDeleteNode={handleDeleteNode}
          onDeleteEdge={handleDeleteEdge}
        />
      )}

      {/* Freehand in-progress SVG overlay (fixed so screen points map 1:1) */}
      {activeTool === 'freehand' && isDrawing && drawScreenPoints.length > 1 && (
        <svg
          className="fixed inset-0 w-full h-full pointer-events-none z-50"
        >
          <path
            d={drawScreenPoints.reduce((path, pt, i) => {
              return i === 0 ? `M ${pt.x} ${pt.y}` : `${path} L ${pt.x} ${pt.y}`
            }, '')}
            fill="none"
            stroke="var(--text-primary)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.7}
          />
        </svg>
      )}

      {/* Shape drag-to-place preview rectangle */}
      {shapeDrag &&
        isShapeTool(activeTool) &&
        (() => {
          const x = Math.min(shapeDrag.start.x, shapeDrag.current.x)
          const y = Math.min(shapeDrag.start.y, shapeDrag.current.y)
          const w = Math.abs(shapeDrag.current.x - shapeDrag.start.x)
          const h = Math.abs(shapeDrag.current.y - shapeDrag.start.y)
          if (w < 4 && h < 4) return null
          return (
            <div
              className="fixed pointer-events-none z-50 border-2 border-accent-primary/70 bg-accent-primary/10 rounded-lg"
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
