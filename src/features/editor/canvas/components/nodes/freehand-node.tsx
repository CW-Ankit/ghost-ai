'use client'

import React from 'react'
import { NodeProps, NodeResizer } from '@xyflow/react'
import { cn } from '@/lib/utils'
import { CanvasNode } from '@/lib/canvas/types'
import { useEditorRoomReadOnly } from '@/features/editor/context/editor-room-context'
import { useShiftKeyHeld } from '../../hooks/use-node-interaction'

function FreehandNodeComponent({ data, selected, width, height }: NodeProps<CanvasNode>) {
  const isReadOnly = useEditorRoomReadOnly()
  const shiftHeld = useShiftKeyHeld(selected)

  const pathData: string = data.pathData || ''
  const strokeColor: string = data.strokeColor || 'var(--text-primary)'
  const strokeWidth: number = data.strokeWidth || 2
  const opacity: number = data.opacity !== undefined ? data.opacity : 100
  const locked = Boolean(data.locked)

  const baseW = data.viewBoxWidth || (typeof width === 'number' && width > 0 ? width : 100)
  const baseH = data.viewBoxHeight || (typeof height === 'number' && height > 0 ? height : 100)

  if (!pathData) return null

  return (
    <div
      className={cn(
        'relative w-full h-full pointer-events-none',
        selected && 'ring-1 ring-accent-primary-text/55 rounded-md'
      )}
      style={{ opacity: opacity / 100 }}
    >
      <NodeResizer
        isVisible={selected && !isReadOnly && !locked}
        minWidth={24}
        minHeight={24}
        keepAspectRatio={shiftHeld}
        handleClassName="border-accent-primary-text bg-accent-primary"
      />
      <svg
        viewBox={`0 0 ${baseW} ${baseH}`}
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible pointer-events-none"
      >
        <path
          d={pathData}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="pointer-events-none"
        />
        <path
          d={pathData}
          fill="none"
          stroke="transparent"
          strokeWidth={Math.max(14, strokeWidth + 10)}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pointerEvents="stroke"
          className="cursor-pointer"
        />
      </svg>
    </div>
  )
}

export const FreehandNode = React.memo(FreehandNodeComponent)
