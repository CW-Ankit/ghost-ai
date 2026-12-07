'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NodeProps, NodeResizer, useReactFlow } from '@xyflow/react'
import {
  BorderStyle,
  CanvasNode,
  FillStyle,
  FontSize,
  NODE_COLORS,
  RoughnessLevel,
} from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { buildRoughShapePaths, hashNodeSeed } from '../../lib/rough-shape'
import { consumeNodeAutoEdit } from '../../lib/canvas-helpers'

const LABEL_SIZE: Record<FontSize, string> = {
  sm: 'text-[11px]',
  md: 'text-xs',
  lg: 'text-sm',
}

function FrameNodeComponent({ id, data, selected, width, height }: NodeProps<CanvasNode>) {
  const { setNodes } = useReactFlow<CanvasNode>()
  const { isReadOnly } = useEditorRoom()
  const [isEditing, setIsEditing] = useState(false)
  const [shiftHeld, setShiftHeld] = useState(false)
  const [label, setLabel] = useState<string>(data.label || 'Frame')
  const inputRef = useRef<HTMLInputElement>(null)

  const color = NODE_COLORS[data.color] || NODE_COLORS.teal
  const borderStyle: BorderStyle = data.borderStyle || 'dashed'
  const fillStyle: FillStyle = data.fillStyle || 'solid'
  const fontSize: FontSize = data.fontSize || 'md'
  const strokeWidth: number = data.strokeWidth || 1.5
  const roughness: RoughnessLevel = data.roughness ?? 1
  const opacity = data.opacity !== undefined ? data.opacity : 100
  const locked = Boolean(data.locked)
  const seed = data.seed || hashNodeSeed(id)

  const boxWidth = typeof width === 'number' && width > 0 ? width : 420
  const boxHeight = typeof height === 'number' && height > 0 ? height : 280

  useEffect(() => {
    setLabel(data.label || 'Frame')
  }, [data.label])

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  useEffect(() => {
    if (!isReadOnly && !locked && consumeNodeAutoEdit(id)) {
      setIsEditing(true)
    }
  }, [id, isReadOnly, locked])

  useEffect(() => {
    if (isReadOnly || locked) return
    const handleEditTrigger = (event: Event) => {
      const detail = (event as CustomEvent<{ nodeId?: string }>).detail
      if (detail?.nodeId === id) {
        setIsEditing(true)
      }
    }
    window.addEventListener('ghost:edit-node-label', handleEditTrigger)
    return () => window.removeEventListener('ghost:edit-node-label', handleEditTrigger)
  }, [id, isReadOnly, locked])

  useEffect(() => {
    if (!selected) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [selected])

  const commitLabel = () => {
    setIsEditing(false)
    const nextLabel = label.trim() || 'Frame'
    setLabel(nextLabel)
    if (nextLabel !== data.label) {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === id ? { ...node, data: { ...node.data, label: nextLabel } } : node
        )
      )
    }
  }

  const roughPaths = useMemo(
    () =>
      buildRoughShapePaths({
        shape: 'frame',
        width: boxWidth,
        height: boxHeight,
        fillColor: `${color.fill}38`,
        strokeColor: selected ? '#00c8d4' : color.stroke,
        fillStyle,
        borderStyle,
        strokeWidth,
        roughness,
        roundness: 'sharp',
        seed,
      }),
    [boxWidth, boxHeight, color.fill, color.stroke, selected, fillStyle, borderStyle, strokeWidth, roughness, seed]
  )

  return (
    <div
      className="relative w-full h-full group"
      style={{ opacity: opacity / 100 }}
      onDoubleClick={(e) => {
        if (isReadOnly || locked) return
        e.stopPropagation()
        setIsEditing(true)
      }}
    >
      <NodeResizer
        isVisible={selected && !isReadOnly && !locked}
        minWidth={200}
        minHeight={140}
        keepAspectRatio={shiftHeld}
        handleClassName="border-accent-primary bg-accent-primary"
      />

      {/* Top-left Frame Title Tab */}
      <div
        className="absolute -top-6 left-0 flex items-center gap-1.5 px-2 py-0.5 rounded-t-md border border-b-0 bg-[#0d1117]/95 backdrop-blur-sm"
        style={{ borderColor: selected ? '#00c8d4' : `${color.stroke}55` }}
      >
        {isEditing ? (
          <input
            ref={inputRef}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={commitLabel}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation()
                commitLabel()
              } else if (e.key === 'Escape') {
                e.stopPropagation()
                setLabel(data.label || 'Frame')
                setIsEditing(false)
              }
            }}
            className={cn(
              'bg-transparent outline-none border-none font-mono font-medium min-w-[60px] max-w-[180px]',
              LABEL_SIZE[fontSize]
            )}
            style={{ color: color.text }}
          />
        ) : (
          <span
            className={cn('font-mono font-medium tracking-tight select-none', LABEL_SIZE[fontSize])}
            style={{ color: color.text }}
          >
            {label}
          </span>
        )}
      </div>

      {/* Rough.js SVG frame container */}
      <svg
        width={boxWidth}
        height={boxHeight}
        viewBox={`0 0 ${boxWidth} ${boxHeight}`}
        className="w-full h-full overflow-visible pointer-events-none"
      >
        {roughPaths.map((p, idx) => (
          <path
            key={idx}
            d={p.d}
            fill={p.fill || 'none'}
            stroke={p.stroke || 'none'}
            strokeWidth={p.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </div>
  )
}

export const FrameNode = React.memo(FrameNodeComponent)
