'use client'

import React, { useEffect, useRef } from 'react'
import { Copy, Trash2, Square, ArrowUp, ArrowDown, Lock, Unlock, MousePointer2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useReactFlow } from '@xyflow/react'
import { LiveObject } from '@liveblocks/client'
import { useMutation as useLiveblocksMutation } from '@liveblocks/react'

interface MenuItemProps {
  label: string
  icon?: React.ReactNode
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}

function MenuItem({ label, icon, onClick, danger, disabled }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center gap-2.5 px-3 py-1.5 text-sm rounded-lg transition-colors text-left',
        'disabled:opacity-40 disabled:pointer-events-none',
        danger
          ? 'text-state-error hover:bg-state-error/10'
          : 'text-text-primary hover:bg-bg-elevated'
      )}
    >
      {icon && <span className="text-text-muted">{icon}</span>}
      {label}
    </button>
  )
}

function MenuSeparator() {
  return <div className="h-px bg-border-subtle my-1 mx-2" />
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
  onDeleteNode?: (nodeId: string) => void
  onDeleteEdge?: (edgeId: string) => void
}

export function ContextMenu({ menu, onClose, onDeleteNode, onDeleteEdge }: ContextMenuProps) {
  const { getNode, getEdge, setNodes, setEdges, screenToFlowPosition } = useReactFlow()
  const menuRef = useRef<HTMLDivElement>(null)

  const node = menu.nodeId ? getNode(menu.nodeId) : undefined
  const edge = menu.edgeId ? getEdge(menu.edgeId) : undefined

  // Click-outside to close
  useEffect(() => {
    const handleDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleDown)
    return () => document.removeEventListener('mousedown', handleDown)
  }, [onClose])

  // Escape to close
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const duplicateNode = () => {
    if (!node) return
    const id = `${node.data.shape || 'node'}-${Date.now()}`
    const newNode = {
      ...node,
      id,
      position: { x: node.position.x + 20, y: node.position.y + 20 },
      selected: false,
      data: { ...(node.data as any) },
    }
    setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), newNode])
    onClose()
  }

  const deleteNode = () => {
    if (!node) return
    if (onDeleteNode) {
      onDeleteNode(node.id)
    } else {
      setNodes((nds) => nds.filter((n) => n.id !== node.id))
      setEdges((eds) => eds.filter((e) => e.source !== node.id && e.target !== node.id))
    }
    onClose()
  }

  const deleteEdge = () => {
    if (!edge) return
    if (onDeleteEdge) {
      onDeleteEdge(edge.id)
    } else {
      setEdges((eds) => eds.filter((e) => e.id !== edge.id))
    }
    onClose()
  }

  const selectAll = () => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: true })))
    setEdges((eds) => eds.map((e) => ({ ...e, selected: true })))
    onClose()
  }

  const bringToFront = () => {
    if (!node) return
    setNodes((nds) => {
      const max = Math.max(...nds.map((n) => (n.style?.zIndex as number) || 0))
      return nds.map((n) => {
        if (n.id !== node.id) return n
        return { ...n, style: { ...n.style, zIndex: max + 1 } }
      })
    })
    onClose()
  }

  const sendToBack = () => {
    if (!node) return
    setNodes((nds) => {
      const min = Math.min(...nds.map((n) => (n.style?.zIndex as number) || 0))
      return nds.map((n) => {
        if (n.id !== node.id) return n
        return { ...n, style: { ...n.style, zIndex: min - 1 } }
      })
    })
    onClose()
  }

  const toggleLock = () => {
    if (!node) return
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id !== node.id) return n
        return { ...n, data: { ...n.data, locked: !(n.data as any).locked } }
      })
    )
    onClose()
  }

  // Clamp position so menu stays within viewport
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1200
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800
  const menuW = 180
  const menuH = 220
  const left = Math.min(menu.x, viewportW - menuW - 8)
  const top = Math.min(menu.y, viewportH - menuH - 8)

  return (
    <div
      ref={menuRef}
      data-canvas-chrome="true"
      className="fixed z-[200] min-w-[168px] p-1 bg-[#0e141c]/95 backdrop-blur-2xl border border-white/[0.08] rounded-xl shadow-[0_16px_40px_-8px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.06)]"
      style={{ left, top }}
    >
      {node && (
        <>
          <MenuItem
            label="Duplicate"
            icon={<Copy className="h-3.5 w-3.5" />}
            onClick={duplicateNode}
          />
          <MenuItem
            label="Bring to Front"
            icon={<ArrowUp className="h-3.5 w-3.5" />}
            onClick={bringToFront}
          />
          <MenuItem
            label="Send to Back"
            icon={<ArrowDown className="h-3.5 w-3.5" />}
            onClick={sendToBack}
          />
          <MenuItem
            label={(node.data as any).locked ? 'Unlock' : 'Lock'}
            icon={
              (node.data as any).locked ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )
            }
            onClick={toggleLock}
          />
          <MenuSeparator />
          <MenuItem
            label="Delete"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={deleteNode}
            danger
          />
        </>
      )}
      {edge && (
        <>
          <MenuItem
            label="Delete Edge"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={deleteEdge}
            danger
          />
        </>
      )}
      {!node && !edge && (
        <>
          <MenuItem
            label="Select All"
            icon={<MousePointer2 className="h-3.5 w-3.5" />}
            onClick={selectAll}
          />
          <MenuItem
            label="Add Rectangle"
            icon={<Square className="h-3.5 w-3.5" />}
            onClick={() => {
              const pos = screenToFlowPosition({ x: menu.x, y: menu.y })
              setNodes((nds) => [
                ...nds,
                {
                  id: `rectangle-${Date.now()}`,
                  type: 'canvasNode',
                  position: pos,
                  data: { label: '', shape: 'rectangle', color: 'default' },
                },
              ])
              onClose()
            }}
          />
        </>
      )}
    </div>
  )
}
