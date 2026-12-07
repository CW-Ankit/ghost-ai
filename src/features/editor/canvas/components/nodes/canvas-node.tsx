'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Handle, Position, NodeResizer, NodeProps, useReactFlow } from '@xyflow/react'
import {
  NODE_COLORS,
  NodeShape,
  BorderStyle,
  FontSize,
  TextAlign,
  FillStyle,
  RoughnessLevel,
  EdgeRoundness,
  CanvasNode as CanvasNodeType,
} from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { useCanvasTool } from '../../context/canvas-tool-context'
import { buildRoughShapePaths, hashNodeSeed } from '../../lib/rough-shape'
import { consumeNodeAutoEdit } from '../../lib/canvas-helpers'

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

function getShapeContentPadding(shape: NodeShape): string {
  if (shape === 'diamond') return 'px-7 py-5'
  if (shape === 'hexagon') return 'px-7 py-2.5'
  if (shape === 'circle') return 'px-4 py-4'
  if (shape === 'cylinder') return 'pt-6 pb-3 px-3.5'
  return 'px-3.5 py-2.5'
}

function RoughNodeShape({
  id,
  shape,
  width,
  height,
  fillColor,
  strokeColor,
  fillStyle,
  borderStyle,
  strokeWidth,
  roughness,
  roundness,
  seed,
  selected,
}: {
  id: string
  shape: NodeShape
  width: number
  height: number
  fillColor: string
  strokeColor: string
  fillStyle: FillStyle
  borderStyle: BorderStyle
  strokeWidth: number
  roughness: RoughnessLevel
  roundness: EdgeRoundness
  seed?: number
  selected: boolean
}) {
  const resolvedSeed = seed ?? hashNodeSeed(id)
  const paths = useMemo(
    () =>
      buildRoughShapePaths({
        shape,
        width,
        height,
        fillColor,
        strokeColor: selected ? '#00c8d4' : strokeColor,
        fillStyle,
        borderStyle,
        strokeWidth: selected ? Math.max(strokeWidth, 2) : strokeWidth,
        roughness,
        roundness,
        seed: resolvedSeed,
      }),
    [
      shape,
      width,
      height,
      fillColor,
      strokeColor,
      selected,
      fillStyle,
      borderStyle,
      strokeWidth,
      roughness,
      roundness,
      resolvedSeed,
    ]
  )

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full overflow-visible"
    >
      {paths.map((p, idx) => (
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
  )
}

const HANDLE_BASE_CLASS =
  '!w-2.5 !h-2.5 !bg-[#0d1117] !border-2 !border-text-secondary hover:!border-accent-primary hover:!scale-125 transition-all duration-150'

function CanvasNodeComponent({ id, data, selected, width, height }: NodeProps<CanvasNodeType>) {
  const { setNodes } = useReactFlow<CanvasNodeType>()
  const { isReadOnly } = useEditorRoom()
  const { activeTool } = useCanvasTool()
  const [isEditing, setIsEditing] = useState(false)
  const [shiftHeld, setShiftHeld] = useState(false)
  const [text, setText] = useState(data.label)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const shape: NodeShape = data.shape || 'rectangle'
  const color = NODE_COLORS[data.color] || NODE_COLORS.default
  const fontSize: FontSize = data.fontSize || 'md'
  const textAlign: TextAlign = data.textAlign || 'center'
  const borderStyle: BorderStyle = data.borderStyle || 'solid'
  const fillStyle: FillStyle = data.fillStyle || 'solid'
  const roughness: RoughnessLevel = data.roughness ?? 1
  const roundness: EdgeRoundness = data.roundness || 'round'
  const strokeWidth: number = data.strokeWidth || 2
  const strokeColor: string = data.strokeColor || color.stroke
  const opacity = data.opacity !== undefined ? data.opacity : 100
  const locked = Boolean(data.locked)

  const boxWidth =
    typeof width === 'number' && width > 0 ? width : shape === 'circle' ? 96 : 160
  const boxHeight =
    typeof height === 'number' && height > 0 ? height : shape === 'circle' ? 96 : 76

  useEffect(() => {
    setText(data.label)
  }, [data.label])

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.select()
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

  const paddingClass = getShapeContentPadding(shape)
  const showConnectHandles = !isReadOnly && !locked && activeTool === 'arrow'
  const handleClass = cn(
    HANDLE_BASE_CLASS,
    showConnectHandles
      ? 'opacity-0 group-hover:opacity-100 pointer-events-auto'
      : 'opacity-0 pointer-events-none'
  )

  return (
    <div
      className="relative w-full h-full group"
      style={{ opacity: opacity / 100 }}
      onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
    >
      {data.diff && (
        <div
          className={cn(
            'absolute -top-3 -right-2 px-1.5 py-0.5 rounded-md text-[9px] font-semibold tracking-wider uppercase select-none shadow-md z-30 pointer-events-none transition-all duration-300 animate-in fade-in zoom-in-90',
            data.diff === 'added'
              ? 'bg-accent-primary-dim text-accent-primary border border-accent-primary/60'
              : 'bg-accent-ai-dim text-accent-ai-text border border-accent-ai/60'
          )}
        >
          {data.diff === 'added' ? '+ New' : 'Updated'}
        </div>
      )}
      <NodeResizer
        isVisible={selected && !isReadOnly && !locked}
        minWidth={48}
        minHeight={40}
        keepAspectRatio={shiftHeld}
        handleClassName="border-accent-primary bg-accent-primary"
      />
      {locked && selected && (
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] text-text-muted uppercase tracking-wider select-none">
          Locked
        </div>
      )}
      <Handle
        id="top-target"
        type="target"
        position={Position.Top}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="top-source"
        type="source"
        position={Position.Top}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="right-target"
        type="target"
        position={Position.Right}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="right-source"
        type="source"
        position={Position.Right}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="bottom-target"
        type="target"
        position={Position.Bottom}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="bottom-source"
        type="source"
        position={Position.Bottom}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="left-target"
        type="target"
        position={Position.Left}
        isConnectable={showConnectHandles}
        className={handleClass}
      />
      <Handle
        id="left-source"
        type="source"
        position={Position.Left}
        isConnectable={showConnectHandles}
        className={handleClass}
      />

      <div
        className={cn(
          'relative w-full h-full transition-all duration-200 flex items-center justify-center text-center',
          data.diff === 'added' &&
            'ring-2 ring-accent-primary/60 ring-offset-2 ring-offset-bg-base rounded-xl',
          data.diff === 'modified' &&
            'ring-2 ring-accent-ai/60 ring-offset-2 ring-offset-bg-base rounded-xl'
        )}
      >
        <RoughNodeShape
          id={id}
          shape={shape}
          width={boxWidth}
          height={boxHeight}
          fillColor={color.fill}
          strokeColor={strokeColor}
          fillStyle={fillStyle}
          borderStyle={borderStyle}
          strokeWidth={strokeWidth}
          roughness={roughness}
          roundness={roundness}
          seed={data.seed}
          selected={selected}
        />

        <div className={cn('absolute inset-0 flex items-center justify-center pointer-events-none', paddingClass)}>
          {isEditing ? (
            <textarea
              ref={textareaRef}
              className={cn(
                'w-full h-full bg-transparent resize-none outline-none border-none p-1',
                FONT_SIZE_MAP[fontSize],
                TEXT_ALIGN_MAP[textAlign],
                'font-medium pointer-events-auto leading-snug'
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
                'font-medium whitespace-pre-wrap break-words leading-snug line-clamp-5 max-w-full'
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
