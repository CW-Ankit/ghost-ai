'use client'

import React, { useState, useEffect, useRef } from 'react'
import { NodeProps, NodeResizer, useReactFlow } from '@xyflow/react'
import { cn } from '@/lib/utils'
import { useEditorRoomReadOnly } from '@/features/editor/context/editor-room-context'
import { CanvasNode, FontSize, NODE_COLORS, TextAlign } from '@/lib/canvas/types'
import { useNodeLabelEditing } from '../../hooks/use-node-interaction'

const FONT_SIZE_MAP: Record<FontSize, string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-xl',
}

const TEXT_ALIGN_MAP: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

function TextNodeComponent({ id, data, selected }: NodeProps<CanvasNode>) {
  const { setNodes } = useReactFlow<CanvasNode>()
  const isReadOnly = useEditorRoomReadOnly()
  const [text, setText] = useState(data.label || '')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const fontSize: FontSize = data.fontSize || 'md'
  const textAlign: TextAlign = data.textAlign || 'center'
  const opacity = data.opacity !== undefined ? data.opacity : 100
  const locked = Boolean(data.locked)
  const [isEditing, setIsEditing] = useNodeLabelEditing({ id, isReadOnly, locked })
  const paletteText =
    data.color && data.color !== 'default'
      ? NODE_COLORS[data.color]?.text
      : 'var(--text-primary)'
  const textColor = data.strokeColor || paletteText || 'var(--text-primary)'

  useEffect(() => {
    setText(data.label || '')
  }, [data.label])

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current
      el.focus()
      el.select()
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [isEditing])

  const commitEdit = () => {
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
    if (e.key === 'Escape') {
      e.stopPropagation()
      setText(data.label || '')
      setIsEditing(false)
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.stopPropagation()
      commitEdit()
    }
  }

  return (
    <div
      className={cn(
        'relative w-full min-w-[60px] min-h-[28px] flex items-center justify-center',
        locked ? 'cursor-default' : 'cursor-text',
        selected && 'ring-1 ring-accent-primary-text/55 rounded-lg'
      )}
      style={{ opacity: opacity / 100 }}
      onDoubleClick={(e) => {
        if (isReadOnly || locked) return
        e.stopPropagation()
        setIsEditing(true)
      }}
    >
      <NodeResizer
        isVisible={selected && !isReadOnly && !locked}
        minWidth={60}
        minHeight={28}
        handleClassName="border-accent-primary-text bg-accent-primary"
      />
      {isEditing ? (
        <textarea
          ref={textareaRef}
          className={cn(
            'bg-transparent resize-none outline-none border-none w-full p-1 overflow-hidden leading-snug',
            FONT_SIZE_MAP[fontSize],
            TEXT_ALIGN_MAP[textAlign],
            'font-medium'
          )}
          style={{ color: textColor, minWidth: 60, minHeight: 28 }}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            e.target.style.height = 'auto'
            e.target.style.height = `${e.target.scrollHeight}px`
          }}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          onMouseDown={(e) => e.stopPropagation()}
          rows={1}
        />
      ) : (
        <span
          className={cn(
            'block w-full p-1 whitespace-pre-wrap break-words pointer-events-none select-none leading-snug',
            FONT_SIZE_MAP[fontSize],
            TEXT_ALIGN_MAP[textAlign],
            'font-medium'
          )}
          style={{ color: textColor }}
        >
          {text || <span className="opacity-30 italic text-text-muted">Text</span>}
        </span>
      )}
    </div>
  )
}

export const TextNode = React.memo(TextNodeComponent)
