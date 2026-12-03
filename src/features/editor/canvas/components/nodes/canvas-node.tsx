'use client'

import React, { useState, useEffect, useRef } from 'react'
import { NodeProps, Handle, Position, NodeResizer, useReactFlow } from '@xyflow/react'
import {
  CanvasNode as CanvasNodeType,
  CanvasNodeData,
  NODE_COLORS,
  NodeShape,
  BorderStyle,
  FontSize,
  TextAlign,
} from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import { useCanvasContext } from '../../context/canvas-context'

const FONT_SIZE_MAP: Record<FontSize, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
}

const TEXT_ALIGN_MAP: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

const BORDER_STYLE_MAP: Record<BorderStyle, React.CSSProperties> = {
  solid: { borderStyle: 'solid' },
  dashed: { borderStyle: 'dashed' },
  dotted: { borderStyle: 'dotted' },
  none: { borderStyle: 'none', borderWidth: 0 },
}

const SHAPE_SVG: Record<
  NodeShape,
  (props: { color: string; selected: boolean; borderStyle?: BorderStyle }) => React.ReactNode
> = {
  rectangle: ({ color, selected, borderStyle = 'solid' }) => (
    <div
      className={cn(
        'w-full h-full rounded-lg border-2 transition-all',
        selected
          ? 'border-accent-primary shadow-[0_0_10px_rgba(0,200,212,0.3)]'
          : 'border-border-default'
      )}
      style={{ backgroundColor: color, ...BORDER_STYLE_MAP[borderStyle] }}
    />
  ),
  pill: ({ color, selected, borderStyle = 'solid' }) => (
    <div
      className={cn(
        'w-full h-full rounded-full border-2 transition-all',
        selected
          ? 'border-accent-primary shadow-[0_0_10px_rgba(0,200,212,0.3)]'
          : 'border-border-default'
      )}
      style={{ backgroundColor: color, ...BORDER_STYLE_MAP[borderStyle] }}
    />
  ),
  circle: ({ color, selected, borderStyle = 'solid' }) => (
    <div
      className={cn(
        'w-full h-full rounded-full border-2 transition-all',
        selected
          ? 'border-accent-primary shadow-[0_0_10px_rgba(0,200,212,0.3)]'
          : 'border-border-default'
      )}
      style={{ backgroundColor: color, ...BORDER_STYLE_MAP[borderStyle] }}
    />
  ),
  diamond: ({ color, selected, borderStyle = 'solid' }) => (
    <svg
      className="w-full h-full overflow-visible"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <polygon
        points="50,0 100,50 50,100 0,50"
        fill={color}
        stroke={selected ? 'var(--accent-primary)' : 'var(--border-default)'}
        strokeWidth="4"
        strokeDasharray={
          borderStyle === 'dashed' ? '8 4' : borderStyle === 'dotted' ? '2 4' : undefined
        }
        strokeOpacity={borderStyle === 'none' ? 0 : 1}
        className="transition-all"
      />
    </svg>
  ),
  hexagon: ({ color, selected, borderStyle = 'solid' }) => (
    <svg
      className="w-full h-full overflow-visible"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <polygon
        points="25,0 75,0 100,50 75,100 25,100 0,50"
        fill={color}
        stroke={selected ? 'var(--accent-primary)' : 'var(--border-default)'}
        strokeWidth="4"
        strokeDasharray={
          borderStyle === 'dashed' ? '8 4' : borderStyle === 'dotted' ? '2 4' : undefined
        }
        strokeOpacity={borderStyle === 'none' ? 0 : 1}
        className="transition-all"
      />
    </svg>
  ),
  cylinder: ({ color, selected, borderStyle = 'solid' }) => (
    <svg
      className="w-full h-full overflow-visible"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <ellipse
        cx="50"
        cy="20"
        rx="40"
        ry="10"
        fill={color}
        stroke={selected ? 'var(--accent-primary)' : 'var(--border-default)'}
        strokeWidth="4"
        strokeDasharray={
          borderStyle === 'dashed' ? '8 4' : borderStyle === 'dotted' ? '2 4' : undefined
        }
        strokeOpacity={borderStyle === 'none' ? 0 : 1}
      />
      <path
        d="M10,20 L10,80 A40,10 0 0,0 90,80 L90,20"
        fill={color}
        stroke={selected ? 'var(--accent-primary)' : 'var(--border-default)'}
        strokeWidth="4"
        strokeDasharray={
          borderStyle === 'dashed' ? '8 4' : borderStyle === 'dotted' ? '2 4' : undefined
        }
        strokeOpacity={borderStyle === 'none' ? 0 : 1}
      />
      <ellipse
        cx="50"
        cy="80"
        rx="40"
        ry="10"
        fill={color}
        stroke={selected ? 'var(--accent-primary)' : 'var(--border-default)'}
        strokeWidth="4"
        strokeDasharray={
          borderStyle === 'dashed' ? '8 4' : borderStyle === 'dotted' ? '2 4' : undefined
        }
        strokeOpacity={borderStyle === 'none' ? 0 : 1}
      />
    </svg>
  ),
  // text and freehand handled by their own node types — these are fallbacks
  text: () => null,
  freehand: () => null,
}

function CanvasNodeComponent(props: any) {
  const { id, data, selected } = props
  const { setNodes } = useReactFlow()
  const { isReadOnly } = useCanvasContext()
  const [isEditing, setIsEditing] = useState(false)
  const [text, setText] = useState(data.label)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const color = NODE_COLORS[data.color] || NODE_COLORS.default
  const fontSize: FontSize = data.fontSize || 'md'
  const textAlign: TextAlign = data.textAlign || 'center'
  const borderStyle: BorderStyle = data.borderStyle || 'solid'
  const opacity = data.opacity !== undefined ? data.opacity : 100
  const locked = data.locked || false

  useEffect(() => {
    setText(data.label)
  }, [data.label])

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.select()
    }
  }, [isEditing])

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (isReadOnly || locked) return
    e.stopPropagation()
    setIsEditing(true)
  }

  const handleBlur = () => {
    setIsEditing(false)
    if (text !== data.label) {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === id) {
            return { ...node, data: { ...node.data, label: text } }
          }
          return node
        })
      )
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.stopPropagation()
      handleBlur()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setText(data.label)
      setIsEditing(false)
    }
  }

  return (
    <div
      className="relative w-full h-full group"
      style={{ opacity: opacity / 100 }}
      onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
    >
      {data.diff && (
        <div
          className={cn(
            'absolute -top-3 -right-2 px-1.5 py-0.5 rounded-full text-[9px] font-semibold tracking-wider uppercase select-none shadow-md z-30 pointer-events-none transition-all duration-300 animate-in fade-in zoom-in-90',
            data.diff === 'added'
              ? 'bg-accent-primary-dim text-accent-primary border border-accent-primary/60 shadow-[0_0_12px_rgba(0,200,212,0.3)]'
              : 'bg-accent-ai-dim text-accent-ai-text border border-accent-ai/60 shadow-[0_0_12px_rgba(100,87,249,0.3)]'
          )}
        >
          {data.diff === 'added' ? '+ New' : 'Updated'}
        </div>
      )}
      <NodeResizer
        isVisible={selected && !isReadOnly && !locked}
        minWidth={100}
        minHeight={50}
        handleClassName="border-accent-primary bg-accent-primary"
      />
      {/* Lock indicator */}
      {locked && selected && (
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] text-text-muted uppercase tracking-wider">
          Locked
        </div>
      )}
      <Handle
        id="top-target"
        type="target"
        position={Position.Top}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="top-source"
        type="source"
        position={Position.Top}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="right-target"
        type="target"
        position={Position.Right}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="right-source"
        type="source"
        position={Position.Right}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="bottom-target"
        type="target"
        position={Position.Bottom}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="bottom-source"
        type="source"
        position={Position.Bottom}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="left-target"
        type="target"
        position={Position.Left}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <Handle
        id="left-source"
        type="source"
        position={Position.Left}
        isConnectable={!isReadOnly && !locked}
        className="w-2 h-2 bg-border-subtle border-none opacity-0 group-hover:opacity-100 transition-opacity"
      />

      <div
        className={cn(
          'relative w-full h-full transition-all duration-200 flex items-center justify-center text-center rounded-xl',
          'px-4 py-3',
          data.diff === 'added' &&
            'ring-2 ring-accent-primary/60 ring-offset-2 ring-offset-bg-base',
          data.diff === 'modified' && 'ring-2 ring-accent-ai/60 ring-offset-2 ring-offset-bg-base'
        )}
      >
        {SHAPE_SVG[data.shape as NodeShape]?.({ color: color.fill, selected, borderStyle })}

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
          {isEditing ? (
            <textarea
              ref={textareaRef}
              className={cn(
                'absolute inset-0 w-full h-full bg-transparent resize-none outline-none border-none p-2',
                FONT_SIZE_MAP[fontSize],
                TEXT_ALIGN_MAP[textAlign],
                'font-medium pointer-events-auto'
              )}
              style={{ color: color.text }}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <span
              className={cn(
                FONT_SIZE_MAP[fontSize],
                TEXT_ALIGN_MAP[textAlign],
                'font-medium whitespace-pre-wrap break-words leading-snug line-clamp-4 max-w-full'
              )}
              style={{ color: color.text }}
            >
              {data.label || <span className="opacity-40 italic">New Node</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export const CanvasNode = React.memo(CanvasNodeComponent)
