'use client'

import React, { useEffect, useRef } from 'react'
import {
  Copy,
  Trash2,
  Square,
  Database,
  Type,
  Frame,
  ArrowUp,
  ArrowDown,
  ArrowUpToLine,
  ArrowDownToLine,
  Lock,
  Unlock,
  MousePointer2,
  Pencil,
  ArrowLeftRight,
  Activity,
  ClipboardPaste,
  Maximize2,
  BoxSelect,
  Workflow,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useReactFlow } from '@xyflow/react'
import { CanvasEdge, CanvasEdgeData, CanvasNode, NODE_COLORS, NodeShape } from '@/lib/canvas/types'
import { useCanvasTool } from '../context/canvas-tool-context'
import { createCanvasNodeId, markNodeForAutoEdit } from '../lib/canvas-helpers'
import {
  cloneSelectionWithEdges,
  findEnclosedNodeIds,
  fitFrameToEnclosedNodes,
  LayerOrderAction,
  reorderNodesLayer,
  reverseCanvasEdge,
} from '../lib/canvas-actions'
import { hashNodeSeed } from '../lib/rough-shape'

interface MenuItemProps {
  label: string
  shortcut?: string
  icon?: React.ReactNode
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}

function MenuItem({ label, shortcut, icon, onClick, danger, disabled }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center justify-between gap-3 px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left',
        'disabled:opacity-40 disabled:pointer-events-none',
        danger
          ? 'text-state-error hover:bg-state-error/10'
          : 'text-text-primary hover:bg-white/[0.06]'
      )}
    >
      <span className="flex items-center gap-2 min-w-0">
        {icon && <span className="text-text-muted shrink-0">{icon}</span>}
        <span className="truncate">{label}</span>
      </span>
      {shortcut && (
        <kbd className="text-[10px] font-mono text-text-faint shrink-0">{shortcut}</kbd>
      )}
    </button>
  )
}

function MenuSeparator() {
  return <div className="h-px bg-white/[0.08] my-1 mx-1.5" />
}

export interface ContextMenuState {
  x: number
  y: number
  nodeId?: string
  edgeId?: string
}

interface ContextMenuProps {
  menu: ContextMenuState
  onClose: () => void
  onDeleteSelection: (nodeIds: string[], edgeIds: string[]) => void
  onCopySelection: () => void
  onPasteAtPosition: (flowPosition: { x: number; y: number }) => void
  onAutoLayout?: () => void
  hasClipboard: boolean
}

export function ContextMenu({
  menu,
  onClose,
  onDeleteSelection,
  onCopySelection,
  onPasteAtPosition,
  onAutoLayout,
  hasClipboard,
}: ContextMenuProps) {
  const { getNode, getEdge, getNodes, getEdges, setNodes, setEdges, screenToFlowPosition, fitView } =
    useReactFlow<CanvasNode, CanvasEdge>()
  const { toolDefaults } = useCanvasTool()
  const menuRef = useRef<HTMLDivElement>(null)

  const node = menu.nodeId ? getNode(menu.nodeId) : undefined
  const edge = menu.edgeId ? getEdge(menu.edgeId) : undefined

  const allNodes = getNodes()
  const selectedNodes = allNodes.filter((n) => n.selected)
  const activeNodes =
    node && selectedNodes.some((n) => n.id === node.id)
      ? selectedNodes
      : node
        ? [node]
        : []
  const activeNodeIds = new Set(activeNodes.map((n) => n.id))
  const isMultiNode = activeNodes.length > 1
  const allLocked = activeNodes.length > 0 && activeNodes.every((n) => Boolean(n.data?.locked))

  useEffect(() => {
    const handleDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleDown)
    return () => document.removeEventListener('mousedown', handleDown)
  }, [onClose])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const handleDuplicate = () => {
    if (activeNodes.length === 0) return
    const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(activeNodes, getEdges(), {
      x: 24,
      y: 24,
    })
    setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...clonedNodes])
    if (clonedEdges.length > 0) {
      setEdges((eds) => [...eds, ...clonedEdges])
    }
    onClose()
  }

  const handleCopy = () => {
    onCopySelection()
    onClose()
  }

  const handleReorder = (action: LayerOrderAction) => {
    if (activeNodeIds.size === 0) return
    setNodes((nds) => reorderNodesLayer(nds, activeNodeIds, action))
    onClose()
  }

  const handleToggleLock = () => {
    if (activeNodeIds.size === 0) return
    const nextLocked = !allLocked
    setNodes((nds) =>
      nds.map((n) =>
        activeNodeIds.has(n.id) ? { ...n, data: { ...n.data, locked: nextLocked } } : n
      )
    )
    onClose()
  }

  const handleDeleteNodes = () => {
    if (activeNodes.length === 0) return
    const unlockedIds = activeNodes.filter((n) => !n.data?.locked).map((n) => n.id)
    if (unlockedIds.length > 0) {
      onDeleteSelection(unlockedIds, [])
    }
    onClose()
  }

  const handleEditNodeLabel = () => {
    if (!node || node.data?.locked || node.data?.shape === 'freehand') return
    window.dispatchEvent(new CustomEvent('ghost:edit-node-label', { detail: { nodeId: node.id } }))
    onClose()
  }

  const handleFitFrame = () => {
    if (!node || node.data?.shape !== 'frame') return
    setNodes((nds) => fitFrameToEnclosedNodes(node.id, nds))
    onClose()
  }

  const handleSelectFrameContents = () => {
    if (!node || node.data?.shape !== 'frame') return
    setNodes((nds) => {
      const enclosed = new Set(findEnclosedNodeIds(node, nds))
      if (enclosed.size === 0) return nds
      return nds.map((n) => ({ ...n, selected: enclosed.has(n.id) }))
    })
    onClose()
  }

  const handleEditEdgeLabel = () => {
    if (!edge) return
    window.dispatchEvent(new CustomEvent('ghost:edit-edge-label', { detail: { edgeId: edge.id } }))
    onClose()
  }

  const handleReverseEdge = () => {
    if (!edge) return
    setEdges((eds) => eds.map((e) => (e.id === edge.id ? reverseCanvasEdge(e) : e)))
    onClose()
  }

  const handleToggleEdgeAnimated = () => {
    if (!edge) return
    const edgeData = (edge.data as CanvasEdgeData | undefined) ?? {}
    setEdges((eds) =>
      eds.map((e) =>
        e.id === edge.id ? { ...e, data: { ...edgeData, animated: !edgeData.animated } } : e
      )
    )
    onClose()
  }

  const handleDeleteEdge = () => {
    if (!edge) return
    onDeleteSelection([], [edge.id])
    onClose()
  }

  const selectAll = () => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: true })))
    setEdges((eds) => eds.map((e) => ({ ...e, selected: true })))
    onClose()
  }

  const quickAddAtCursor = (shape: NodeShape) => {
    const pos = screenToFlowPosition({ x: menu.x, y: menu.y })
    const id = createCanvasNodeId(shape)
    const isFrame = shape === 'frame'
    const isText = shape === 'text'
    const width = isFrame ? 420 : 160
    const height = isFrame ? 280 : isText ? undefined : 76
    if (!isFrame) markNodeForAutoEdit(id)

    const palette = NODE_COLORS[toolDefaults.color] || NODE_COLORS.default
    const newNode: CanvasNode = {
      id,
      type: isFrame ? 'frameNode' : isText ? 'textNode' : 'canvasNode',
      position: {
        x: Math.round(pos.x - (isText ? 40 : width / 2)),
        y: Math.round(pos.y - (isText ? 16 : (height ?? 76) / 2)),
      },
      style: height ? { width, height } : { width },
      ...(isFrame ? { zIndex: -10 } : {}),
      data: {
        label: isFrame ? 'Container' : '',
        shape,
        color: isFrame && toolDefaults.color === 'default' ? 'teal' : toolDefaults.color,
        strokeColor: isText
          ? toolDefaults.color === 'default'
            ? 'var(--text-primary)'
            : palette.text
          : palette.stroke,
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
    setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), { ...newNode, selected: true }])
    onClose()
  }

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1200
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800
  const menuW = 216
  const menuH = 310
  const left = Math.max(8, Math.min(menu.x, viewportW - menuW - 8))
  const top = Math.max(8, Math.min(menu.y, viewportH - menuH - 8))

  return (
    <div
      ref={menuRef}
      data-canvas-chrome="true"
      className="fixed z-[200] w-[210px] p-1.5 bg-[#0e141c]/95 backdrop-blur-2xl border border-white/[0.09] rounded-xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.06)]"
      style={{ left, top }}
    >
      {node && (
        <>
          {!isMultiNode && node.data?.shape !== 'freehand' && !node.data?.locked && (
            <MenuItem
              label="Edit Label"
              shortcut="Enter"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={handleEditNodeLabel}
            />
          )}
          <MenuItem
            label={isMultiNode ? `Copy (${activeNodes.length})` : 'Copy'}
            shortcut="Ctrl+C"
            icon={<Copy className="h-3.5 w-3.5" />}
            onClick={handleCopy}
          />
          <MenuItem
            label={isMultiNode ? `Duplicate (${activeNodes.length})` : 'Duplicate'}
            shortcut="Ctrl+D"
            icon={<Copy className="h-3.5 w-3.5" />}
            onClick={handleDuplicate}
          />

          {!isMultiNode && node.data?.shape === 'frame' && (
            <>
              <MenuSeparator />
              <MenuItem
                label="Select Contents"
                icon={<BoxSelect className="h-3.5 w-3.5" />}
                onClick={handleSelectFrameContents}
              />
              <MenuItem
                label="Fit Frame to Contents"
                icon={<Maximize2 className="h-3.5 w-3.5" />}
                onClick={handleFitFrame}
              />
            </>
          )}

          <MenuSeparator />
          <MenuItem
            label="Bring to Front"
            shortcut="Ctrl+Shift+]"
            icon={<ArrowUpToLine className="h-3.5 w-3.5" />}
            onClick={() => handleReorder('front')}
          />
          <MenuItem
            label="Bring Forward"
            shortcut="Ctrl+]"
            icon={<ArrowUp className="h-3.5 w-3.5" />}
            onClick={() => handleReorder('forward')}
          />
          <MenuItem
            label="Send Backward"
            shortcut="Ctrl+["
            icon={<ArrowDown className="h-3.5 w-3.5" />}
            onClick={() => handleReorder('backward')}
          />
          <MenuItem
            label="Send to Back"
            shortcut="Ctrl+Shift+["
            icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            onClick={() => handleReorder('back')}
          />

          <MenuSeparator />
          <MenuItem
            label={allLocked ? 'Unlock' : 'Lock'}
            icon={allLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            onClick={handleToggleLock}
          />
          <MenuItem
            label={isMultiNode ? `Delete (${activeNodes.length})` : 'Delete'}
            shortcut="Del"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={handleDeleteNodes}
            disabled={allLocked}
            danger
          />
        </>
      )}

      {edge && (
        <>
          <MenuItem
            label="Edit Label"
            shortcut="Enter"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={handleEditEdgeLabel}
          />
          <MenuItem
            label="Reverse Direction"
            icon={<ArrowLeftRight className="h-3.5 w-3.5" />}
            onClick={handleReverseEdge}
          />
          <MenuItem
            label={(edge.data as CanvasEdgeData | undefined)?.animated ? 'Stop Flow Animation' : 'Animate Data Flow'}
            icon={<Activity className="h-3.5 w-3.5" />}
            onClick={handleToggleEdgeAnimated}
          />
          <MenuSeparator />
          <MenuItem
            label="Delete Connector"
            shortcut="Del"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={handleDeleteEdge}
            danger
          />
        </>
      )}

      {!node && !edge && (
        <>
          {hasClipboard && (
            <>
              <MenuItem
                label="Paste Here"
                shortcut="Ctrl+V"
                icon={<ClipboardPaste className="h-3.5 w-3.5" />}
                onClick={() => {
                  onPasteAtPosition(screenToFlowPosition({ x: menu.x, y: menu.y }))
                  onClose()
                }}
              />
              <MenuSeparator />
            </>
          )}
          <MenuItem
            label="Select All"
            shortcut="Ctrl+A"
            icon={<MousePointer2 className="h-3.5 w-3.5" />}
            onClick={selectAll}
          />
          <MenuItem
            label="Fit All in View"
            shortcut="Shift+1"
            icon={<Maximize2 className="h-3.5 w-3.5" />}
            onClick={() => {
              fitView({ duration: 300, padding: 0.2 })
              onClose()
            }}
          />
          {onAutoLayout && (
            <MenuItem
              label="Tidy Layout"
              shortcut="Ctrl+Shift+L"
              icon={<Workflow className="h-3.5 w-3.5" />}
              onClick={() => {
                onAutoLayout()
                onClose()
              }}
            />
          )}
          <MenuSeparator />
          <MenuItem
            label="Add Rectangle"
            icon={<Square className="h-3.5 w-3.5" />}
            onClick={() => quickAddAtCursor('rectangle')}
          />
          <MenuItem
            label="Add Database"
            icon={<Database className="h-3.5 w-3.5" />}
            onClick={() => quickAddAtCursor('cylinder')}
          />
          <MenuItem
            label="Add Text"
            icon={<Type className="h-3.5 w-3.5" />}
            onClick={() => quickAddAtCursor('text')}
          />
          <MenuItem
            label="Add Container Frame"
            icon={<Frame className="h-3.5 w-3.5" />}
            onClick={() => quickAddAtCursor('frame')}
          />
        </>
      )}
    </div>
  )
}
