'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getSmoothStepPath,
  getStraightPath,
  getBezierPath,
  MarkerType,
  useReactFlow,
} from '@xyflow/react'
import { cn } from '@/lib/utils'
import { useCanvasContext } from '../../context/canvas-context'
import { EdgeLineStyle, EdgeArrowType } from '@/lib/canvas/types'

const DASH_MAP: Record<EdgeLineStyle, string | undefined> = {
  solid: undefined,
  dashed: '6 3',
  dotted: '2 3',
}

function getMarkerUrl(
  arrowType: EdgeArrowType,
  edgeId: string,
  side: 'start' | 'end'
): string | undefined {
  if (arrowType === 'none') return undefined
  if (
    arrowType === 'both' ||
    (arrowType === 'arrow' && side === 'end') ||
    (arrowType === 'open' && side === 'end')
  ) {
    return `url(#${edgeId}-${side})`
  }
  return undefined
}

function CanvasEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
  markerEnd: defaultMarkerEnd,
}: EdgeProps) {
  const { setEdges } = useReactFlow()
  const { isReadOnly } = useCanvasContext()
  const [isEditing, setIsEditing] = useState(false)
  const [label, setLabel] = useState<string>((data as any)?.label || '')
  const inputRef = useRef<HTMLInputElement>(null)

  const lineStyle: EdgeLineStyle = (data as any)?.lineStyle || 'solid'
  const arrowType: EdgeArrowType = (data as any)?.arrowType || 'arrow'
  const strokeColor: string = (data as any)?.strokeColor || 'var(--border-default)'

  useEffect(() => {
    setLabel((data as any)?.label || '')
  }, [(data as any)?.label])

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (isReadOnly) return
    e.stopPropagation()
    setIsEditing(true)
  }

  const handleBlur = () => {
    setIsEditing(false)
    if (label !== (data as any)?.label) {
      setEdges((eds) =>
        eds.map((edge) => {
          if (edge.id === id) {
            return { ...edge, data: { ...edge.data, label } }
          }
          return edge
        })
      )
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.stopPropagation()
      handleBlur()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setLabel((data as any)?.label || '')
      setIsEditing(false)
    }
  }

  const dashArray = DASH_MAP[lineStyle]
  const selectedColor = 'var(--accent-primary)'
  const finalColor = selected ? selectedColor : strokeColor

  // Build marker IDs for custom arrows
  const markerEndId = `${id}-end`
  const markerStartId = `${id}-start`
  const showEndMarker = arrowType === 'arrow' || arrowType === 'both' || arrowType === 'open'
  const showStartMarker = arrowType === 'both'
  const isOpen = arrowType === 'open'

  return (
    <>
      {/* Inline SVG defs for custom markers */}
      <defs>
        {showEndMarker && (
          <marker
            id={markerEndId}
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            {isOpen ? (
              <polyline
                points="0 0, 9 3.5, 0 7"
                fill="none"
                stroke={finalColor}
                strokeWidth="1.5"
              />
            ) : (
              <polygon points="0 0, 10 3.5, 0 7" fill={finalColor} />
            )}
          </marker>
        )}
        {showStartMarker && (
          <marker
            id={markerStartId}
            markerWidth="10"
            markerHeight="7"
            refX="1"
            refY="3.5"
            orient="auto-start-reverse"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill={finalColor} />
          </marker>
        )}
      </defs>

      {/* Visible edge path */}
      <path
        id={id}
        className="transition-all duration-200"
        d={edgePath}
        fill="none"
        stroke={finalColor}
        strokeWidth={selected ? 2 : 1}
        strokeDasharray={dashArray}
        strokeOpacity={selected ? 1 : 0.6}
        markerEnd={showEndMarker ? `url(#${markerEndId})` : undefined}
        markerStart={showStartMarker ? `url(#${markerStartId})` : undefined}
      />
      {/* Invisible wider path for easier clicking */}
      <path
        className="invisible stroke-transparent stroke-[10px]"
        d={edgePath}
        fill="none"
        onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="flex items-center justify-center"
        >
          {isEditing ? (
            <input
              ref={inputRef}
              className="bg-bg-surface border border-border-default text-text-primary text-xs px-2 py-1 rounded-md outline-none min-w-[50px]"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <div
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-medium transition-all',
                isReadOnly ? 'cursor-default' : 'cursor-pointer',
                label
                  ? 'bg-bg-surface border border-border-default text-text-primary shadow-sm'
                  : 'bg-transparent text-text-secondary opacity-0 hover:opacity-40 italic'
              )}
              onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
            >
              {label || 'label'}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const CanvasEdge = React.memo(CanvasEdgeComponent)
