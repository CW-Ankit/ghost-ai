'use client'

import React from 'react'
import { NodeProps } from '@xyflow/react'
import { cn } from '@/lib/utils'

function FreehandNodeComponent(props: any) {
  const { data, selected } = props
  const pathData: string = data.pathData || ''
  const strokeColor: string = data.strokeColor || 'var(--text-primary)'
  const strokeWidth: number = data.strokeWidth || 2
  const opacity: number = data.opacity !== undefined ? data.opacity : 100

  if (!pathData) return null

  return (
    <div
      className={cn(
        'relative w-full h-full pointer-events-none',
        selected && 'ring-1 ring-accent-primary/50 rounded-lg'
      )}
      style={{ opacity: opacity / 100 }}
    >
      <svg
        className="absolute inset-0 w-full h-full overflow-visible"
        style={{ pointerEvents: 'none' }}
      >
        <path
          d={pathData}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export const FreehandNode = React.memo(FreehandNodeComponent)
