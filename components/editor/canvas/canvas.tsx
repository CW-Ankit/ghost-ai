'use client'

import React, { useCallback, useEffect, useState, useRef } from 'react'
import {
  ReactFlow,
  Background,
  MiniMap,
  useReactFlow,
  MarkerType,
  PanOnScrollMode,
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
import { LiveObject, LiveMap } from '@liveblocks/client'
import { CanvasNode } from './nodes/canvas-node'
import { TextNode } from './nodes/text-node'
import { FreehandNode } from './nodes/freehand-node'
import { CanvasEdge } from './edges/canvas-edge'
import { CanvasToolbar } from './toolbar'
import { CanvasControlBar } from './canvas-control-bar'
import { PresenceAvatars } from './presence-avatars'
import { LiveCursors } from './live-cursors'
import { CanvasContextProvider, useCanvasContext } from './canvas-context'
import { CanvasToolProvider, useCanvasTool } from './canvas-tool-context'
import { PropertiesPanel } from './properties-panel'
import { ContextMenu, ContextMenuState } from './context-menu'
import { GhostConnecting, GhostEmptyCanvas } from '@/components/illustrations'
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts'
import { useCanvasAutosave } from '@/hooks/use-canvas-autosave'
import { useAppSettings } from '@/hooks/use-app-settings'
import { useSaveContext } from './save-context'
import { NodeShape, CanvasTool } from '@/types/canvas'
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
const SHAPE_TOOLS: CanvasTool[] = ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon']

function getDefaultNodeSize(shape: NodeShape): { width: number; height: number } {
  if (shape === 'circle') return { width: 80, height: 80 }
  if (shape === 'diamond') return { width: 120, height: 90 }
  return { width: 150, height: 70 }
}

function CanvasInner({ projectId }: { projectId: string }) {
  const params = useParams()
  const roomId = params?.roomId as string
  const { isReadOnly } = useCanvasContext()
  const { activeTool, setTool } = useCanvasTool()
  const { settings } = useAppSettings()

  const { nodes, edges, onNodesChange, onEdgesChange, onConnect } = useLiveblocksFlow() as any

  const { screenToFlowPosition, zoomIn, zoomOut, fitView, getNodes, getEdges, setNodes, setEdges } =
    useReactFlow()

  const undo = useUndo()
  const redo = useRedo()
  const canUndo = useCanUndo()
  const canRedo = useCanRedo()
  const updateMyPresence = useUpdateMyPresence()

  // ——— Freehand drawing state ———
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawPoints, setDrawPoints] = useState<{ x: number; y: number }[]>([])
  const [drawScreenPoints, setDrawScreenPoints] = useState<{ x: number; y: number }[]>([])
  const freehandNodeIdRef = useRef<string | null>(null)
  const svgOverlayRef = useRef<SVGSVGElement>(null)

  // ——— Drag-to-place shape state ———
  const [shapeDrag, setShapeDrag] = useState<{
    start: { x: number; y: number }
    current: { x: number; y: number }
  } | null>(null)

  // ——— Context menu state ———
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  // ——— Clipboard state ———
  const clipboardRef = useRef<any[]>([])

  const handleZoomIn = useCallback(() => zoomIn({ duration: 300 }), [zoomIn])
  const handleZoomOut = useCallback(() => zoomOut({ duration: 300 }), [zoomOut])
  const handleFitView = useCallback(() => fitView({ duration: 300 }), [fitView])

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      updateMyPresence({ cursor: position })

      if (activeTool === 'freehand' && isDrawing) {
        setDrawScreenPoints((pts) => [...pts, { x: event.clientX, y: event.clientY }])
        setDrawPoints((pts) => [...pts, position])
      }

      if (activeTool !== 'freehand' && SHAPE_TOOLS.includes(activeTool as any) && shapeDrag) {
        setShapeDrag((prev) =>
          prev ? { ...prev, current: { x: event.clientX, y: event.clientY } } : prev
        )
      }
    },
    [screenToFlowPosition, updateMyPresence, activeTool, isDrawing, shapeDrag]
  )

  const handleMouseLeave = useCallback(
    (event: React.MouseEvent) => {
      if (event.currentTarget === event.target) {
        updateMyPresence({ cursor: null })
      }
    },
    [updateMyPresence]
  )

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
      const target = e.target as HTMLElement
      const isEditing =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      if (isEditing) return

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
          id: `${n.data?.shape || 'node'}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          position: { x: n.position.x + offset, y: n.position.y + offset },
          selected: true,
          data: { ...(n.data as any) },
        }))
        setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...pasted])
      }

      if (isModifier && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        const selected = getNodes().filter((n) => n.selected)
        if (selected.length === 0) return
        const duplicated = selected.map((n) => ({
          ...n,
          id: `${n.data?.shape || 'node'}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          position: { x: n.position.x + 20, y: n.position.y + 20 },
          selected: true,
          data: { ...(n.data as any) },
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

      if (activeTool === 'freehand') {
        event.preventDefault()
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        setIsDrawing(true)
        setDrawPoints([position])
        setDrawScreenPoints([{ x: event.clientX, y: event.clientY }])
        freehandNodeIdRef.current = null
        return
      }

      if (SHAPE_TOOLS.includes(activeTool as any)) {
        setShapeDrag({
          start: { x: event.clientX, y: event.clientY },
          current: { x: event.clientX, y: event.clientY },
        })
        return
      }
    },
    [isReadOnly, activeTool, screenToFlowPosition]
  )

  // ——— Mouse up — commit shape or freehand ———
  const handleMouseUp = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return

      // Finish freehand drawing
      if (activeTool === 'freehand' && isDrawing) {
        setIsDrawing(false)
        if (drawPoints.length < 2) {
          setDrawPoints([])
          setDrawScreenPoints([])
          return
        }
        // Build SVG path string from flow-space points
        const pathData = drawPoints.reduce((path, pt, i) => {
          return i === 0 ? `M ${pt.x} ${pt.y}` : `${path} L ${pt.x} ${pt.y}`
        }, '')
        // Calculate bounding box
        const xs = drawPoints.map((p) => p.x)
        const ys = drawPoints.map((p) => p.y)
        const minX = Math.min(...xs)
        const minY = Math.min(...ys)
        const maxX = Math.max(...xs)
        const maxY = Math.max(...ys)
        const w = Math.max(maxX - minX, 20)
        const h = Math.max(maxY - minY, 20)
        const id = `freehand-${Date.now()}`
        const newNode = {
          id,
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
        setNodes((nds: any[]) => [...nds, newNode])
        setDrawPoints([])
        setDrawScreenPoints([])
        setTool('select')
        return
      }

      // Finish shape drag-to-place
      if (SHAPE_TOOLS.includes(activeTool as any) && shapeDrag) {
        const dx = Math.abs(shapeDrag.current.x - shapeDrag.start.x)
        const dy = Math.abs(shapeDrag.current.y - shapeDrag.start.y)
        const shape = activeTool as NodeShape
        let position: { x: number; y: number }
        let width: number
        let height: number

        if (dx < 8 && dy < 8) {
          // Click with no drag — use default size
          const defaults = getDefaultNodeSize(shape)
          width = defaults.width
          height = defaults.height
          position = screenToFlowPosition({
            x: shapeDrag.start.x - width / 2,
            y: shapeDrag.start.y - height / 2,
          })
        } else {
          // Use drag bounds
          const startFlow = screenToFlowPosition({ x: shapeDrag.start.x, y: shapeDrag.start.y })
          const endFlow = screenToFlowPosition({ x: shapeDrag.current.x, y: shapeDrag.current.y })
          position = {
            x: Math.min(startFlow.x, endFlow.x),
            y: Math.min(startFlow.y, endFlow.y),
          }
          width = Math.abs(endFlow.x - startFlow.x) || 150
          height = Math.abs(endFlow.y - startFlow.y) || 70
        }

        const id = `${shape}-${Date.now()}`
        setNodes((nds: any[]) => [
          ...nds,
          {
            id,
            type: 'canvasNode',
            position,
            style: { width, height },
            data: { label: '', shape, color: 'default' },
          },
        ])
        setShapeDrag(null)
        setTool('select')
        return
      }

      setShapeDrag(null)
    },
    [
      isReadOnly,
      activeTool,
      isDrawing,
      drawPoints,
      shapeDrag,
      screenToFlowPosition,
      setNodes,
      setTool,
    ]
  )

  // ——— Canvas click — place text node ———
  const handleCanvasClick = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return
      // Only fire when clicking directly on the canvas background (pane)
      const target = event.target as HTMLElement
      if (!target.classList.contains('react-flow__pane')) return

      if (activeTool === 'text') {
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
        const id = `text-${Date.now()}`
        setNodes((nds: any[]) => [
          ...nds,
          {
            id,
            type: 'textNode',
            position,
            style: { width: 160, height: 40 },
            data: { label: '', shape: 'text', color: 'default' },
          },
        ])
        setTool('select')
      }
    },
    [isReadOnly, activeTool, screenToFlowPosition, setNodes, setTool]
  )

  // ——— Eraser — delete on node/edge click ———
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: any) => {
      if (isReadOnly || activeTool !== 'eraser') return
      setNodes((nds: any[]) => nds.filter((n) => n.id !== node.id))
      setEdges((eds: any[]) => eds.filter((e) => e.source !== node.id && e.target !== node.id))
    },
    [isReadOnly, activeTool, setNodes, setEdges]
  )

  const handleEdgeClick = useCallback(
    (_: React.MouseEvent, edge: any) => {
      if (isReadOnly || activeTool !== 'eraser') return
      setEdges((eds: any[]) => eds.filter((e) => e.id !== edge.id))
    },
    [isReadOnly, activeTool, setEdges]
  )

  // ——— Right-click context menu ———
  const handleContextMenu = useCallback(
    (event: React.MouseEvent) => {
      if (isReadOnly) return
      event.preventDefault()
      setContextMenu({ x: event.clientX, y: event.clientY })
    },
    [isReadOnly]
  )

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: any) => {
      if (isReadOnly) return
      event.preventDefault()
      setContextMenu({ x: event.clientX, y: event.clientY, nodeId: node.id })
    },
    [isReadOnly]
  )

  const handleEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: any) => {
      if (isReadOnly) return
      event.preventDefault()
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
    ({ storage }, savedData: { nodes: any[]; edges: any[] }) => {
      const flow = storage.get('flow') as any
      if (!flow) {
        const nodesMap = new LiveMap()
        const edgesMap = new LiveMap()
        savedData.nodes.forEach((n) => {
          nodesMap.set(
            n.id,
            new LiveObject<any>({
              id: n.id,
              type: n.type || 'canvasNode',
              position: n.position,
              data: new LiveObject(n.data as any),
              ...(n.style ? { style: n.style } : {}),
            })
          )
        })
        savedData.edges.forEach((e) => {
          edgesMap.set(
            e.id,
            new LiveObject<any>({
              id: e.id,
              source: e.source,
              target: e.target,
              sourceHandle: e.sourceHandle,
              targetHandle: e.targetHandle,
              type: e.type || 'canvasEdge',
              markerEnd: e.markerEnd,
              data: new LiveObject((e.data || {}) as any),
            })
          )
        })
        storage.set('flow', new LiveObject({ nodes: nodesMap, edges: edgesMap }))
        return
      }

      const nodesMap = flow.get('nodes')
      const edgesMap = flow.get('edges')

      if (nodesMap) {
        for (const key of Array.from(nodesMap.keys())) nodesMap.delete(key)
        for (const node of savedData.nodes) {
          nodesMap.set(
            node.id,
            new LiveObject<any>({
              id: node.id,
              type: node.type || 'canvasNode',
              position: node.position,
              data: new LiveObject(node.data as any),
              ...(node.style ? { style: node.style } : {}),
            })
          )
        }
      }

      if (edgesMap) {
        for (const key of Array.from(edgesMap.keys())) edgesMap.delete(key)
        for (const edge of savedData.edges) {
          edgesMap.set(
            edge.id,
            new LiveObject<any>({
              id: edge.id,
              source: edge.source,
              target: edge.target,
              sourceHandle: edge.sourceHandle,
              targetHandle: edge.targetHandle,
              type: edge.type || 'canvasEdge',
              markerEnd: edge.markerEnd,
              data: new LiveObject((edge.data || {}) as any),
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
            const payload = await res.json()
            const canvasData = payload?.canvas ?? payload
            if (canvasData?.nodes && canvasData.nodes.length > 0) {
              loadSavedState({ nodes: canvasData.nodes, edges: canvasData.edges || [] })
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
      loadSavedState({
        nodes: templateDoc.nodes,
        edges: templateDoc.edges || [],
      })
      setTimeout(() => fitView({ duration: 400, padding: 0.2 }), 150)
    }
  }, [nodes, edges, projectId, canvasBlobUrl, templateDoc, loadSavedState, fitView])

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

  // Determine cursor based on active tool
  const cursorClass =
    activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'eraser'
        ? 'cursor-crosshair'
        : SHAPE_TOOLS.includes(activeTool as any)
          ? 'cursor-crosshair'
          : activeTool === 'text'
            ? 'cursor-text'
            : activeTool === 'freehand'
              ? 'cursor-crosshair'
              : 'cursor-default'

  const themeBgClass =
    settings.canvasTheme === 'blueprint'
      ? 'bg-[#091422]'
      : settings.canvasTheme === 'midnight'
        ? 'bg-[#070b14]'
        : 'bg-base'

  return (
    <div
      className={`h-full w-full ${themeBgClass} relative overflow-hidden ${cursorClass}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onClick={handleCanvasClick}
      onContextMenu={handleContextMenu}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={isReadOnly ? undefined : onNodesChange}
        onEdgesChange={isReadOnly ? undefined : onEdgesChange}
        onConnect={isReadOnly ? undefined : onConnect}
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
        nodeTypes={nodeTypes as any}
        edgeTypes={edgeTypes as any}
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
            variant={
              settings.gridStyle === 'lines'
                ? ('lines' as any)
                : settings.gridStyle === 'crosses'
                  ? ('cross' as any)
                  : ('dots' as any)
            }
          />
        )}
        {settings.showMinimap && (
          <MiniMap
            className="bg-bg-surface border border-border-default rounded-xl"
            nodeColor="var(--accent-primary)"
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

      {/* Left toolbar */}
      {!isReadOnly && <CanvasToolbar />}

      {/* Empty canvas hint */}
      {nodes.length === 0 && edges.length === 0 && !isReadOnly && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6 select-none">
          <GhostEmptyCanvas size={160} theme="dark" className="mb-2 opacity-90" />
          <p className="text-xs font-medium text-text-secondary">
            Pick a shape on the left or ask Ghost AI on the right to start mapping.
          </p>
        </div>
      )}

      {/* Floating properties panel */}
      <PropertiesPanel />

      {/* Context menu */}
      {contextMenu && <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />}

      {/* Freehand in-progress SVG overlay */}
      {activeTool === 'freehand' && isDrawing && drawScreenPoints.length > 1 && (
        <svg
          ref={svgOverlayRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-50"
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
        SHAPE_TOOLS.includes(activeTool as any) &&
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
  const isReadOnly = propIsReadOnly ?? Boolean((project as any)?.isReadOnly)

  return (
    <CanvasContextProvider isReadOnly={isReadOnly}>
      <CanvasToolProvider>
        <div className="h-full w-full">
          <CanvasInner projectId={projectId} />
        </div>
      </CanvasToolProvider>
    </CanvasContextProvider>
  )
}
