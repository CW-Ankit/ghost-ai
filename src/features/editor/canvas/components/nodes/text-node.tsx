'use client'

import React, { useState, useEffect, useRef } from 'react'
import { NodeProps, useReactFlow } from '@xyflow/react'
import { cn } from '@/lib/utils'
import { useCanvasContext } from '../../context/canvas-context'
import { FontSize, TextAlign } from '@/lib/canvas/types'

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

function TextNodeComponent(props: any) {
  const { id, data, selected } = props
  const { setNodes } = useReactFlow()
  const { isReadOnly } = useCanvasContext()
  const [isEditing, setIsEditing] = useState(false)
  const [text, setText] = useState(data.label || '')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const fontSize: FontSize = data.fontSize || 'md'
  const textAlign: TextAlign = data.textAlign || 'center'
  const opacity = data.opacity !== undefined ? data.opacity : 100
  const strokeColor = data.strokeColor || 'var(--text-primary)'

  useEffect(() => {
    setText(data.label || '')
  }, [data.label])

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.select()
    }
  }, [isEditing])

  // Auto-enter edit on mount if newly created (empty label)
  useEffect(() => {
    if (!data.label && !isReadOnly) {
      setIsEditing(true)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
        'relative min-w-[80px] min-h-[32px] flex items-center justify-center cursor-text',
        selected && 'ring-1 ring-accent-primary/50 rounded-lg'
      )}
      style={{ opacity: opacity / 100 }}
      onDoubleClick={() => !isReadOnly && setIsEditing(true)}
    >
      {isEditing ? (
        <textarea
          ref={textareaRef}
          className={cn(
            'bg-transparent resize-none outline-none border-none w-full h-full p-1',
            FONT_SIZE_MAP[fontSize],
            TEXT_ALIGN_MAP[textAlign],
            'font-medium'
          )}
          style={{ color: strokeColor, minWidth: 80, minHeight: 32 }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          onMouseDown={(e) => e.stopPropagation()}
          rows={1}
        />
      ) : (
        <span
          className={cn(
            'block p-1 whitespace-pre-wrap break-words pointer-events-none select-none',
            FONT_SIZE_MAP[fontSize],
            TEXT_ALIGN_MAP[textAlign],
            'font-medium'
          )}
          style={{ color: strokeColor }}
        >
          {text || <span className="opacity-30 italic text-text-muted">Text</span>}
        </span>
      )}
    </div>
  )
}

export const TextNode = React.memo(TextNodeComponent)
