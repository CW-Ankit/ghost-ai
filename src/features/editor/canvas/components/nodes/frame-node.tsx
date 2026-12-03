'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NodeResizer, useReactFlow } from '@xyflow/react'
import { BorderStyle, FontSize, NODE_COLORS, RoughnessLevel } from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import { useCanvasContext } from '../../context/canvas-context'
import { buildRoughShapePaths, hashNodeSeed } from '../../lib/rough-shape'

const LABEL_SIZE: Record<FontSize, string> = {
  sm: 'text-[11px]',
  md: 'text-xs',
  lg: 'text-sm',
}

function FrameNodeComponent(props: any) {
  const { id, data, selected, width, height } = props
  const { setNodes } = useReactFlow()
  const { isReadOnly } = useCanvasContext()
  const [isEditing, setIsEditing] = useState(false)
  const [label, setLabel] = useState<string>(data.label || 'Frame')
  const inputRef = useRef<HTMLInputElement>(null)

  const color = NODE_COLORS[data.color] || NODE_COLORS.teal
  const borderStyle: BorderStyle = data.borderStyle || 'dashed'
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
        fillStyle: data.fillStyle === 'none' ? 'none' : 'solid',
        borderStyle,
        strokeWidth,
        roughness,
        roundness: 'sharp',
        seed,
      }),
    [boxWidth, boxHeight, color.fill, color.stroke, selected, data.fillStyle, borderStyle, strokeWidth, roughness, seed]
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
