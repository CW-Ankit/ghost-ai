'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  EdgeLabelRenderer,
  EdgeProps,
  useReactFlow,
} from '@xyflow/react'
import { cn } from '@/lib/utils'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { useEdgeRoutePlan } from '@/features/editor/canvas/context/edge-routing-context'
import { resolveRoutedEdgeGeometry } from '@/features/editor/canvas/lib/edge-routing'
import { subscribeEditEdgeLabel } from '../../lib/canvas-commands'
import {
  CanvasEdgeData,
  EdgeArrowType,
  EdgeLineStyle,
  EdgeLineType,
} from '@/lib/canvas/types'

const DASH_MAP: Record<EdgeLineStyle, string | undefined> = {
  solid: undefined,
  dashed: '6 4',
  dotted: '2 4',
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
}: EdgeProps) {
  const { setEdges } = useReactFlow()
  const { isReadOnly } = useEditorRoom()
  const routePlan = useEdgeRoutePlan(id)
  const edgeData = (data as CanvasEdgeData | undefined) ?? {}
  const [isEditing, setIsEditing] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [draftLabel, setDraftLabel] = useState<string>(edgeData.label || '')
  const inputRef = useRef<HTMLInputElement>(null)

  const lineStyle: EdgeLineStyle = edgeData.lineStyle || 'solid'
  const lineType: EdgeLineType = edgeData.lineType || 'smooth'
  const arrowType: EdgeArrowType = edgeData.arrowType || 'arrow'
  const strokeColor: string = edgeData.strokeColor || 'var(--border-subtle)'
  const baseStrokeWidth: number = edgeData.strokeWidth || 1.5
  const isAnimated = Boolean(edgeData.animated)
  const committedLabel = edgeData.label || ''

  const startEditing = React.useCallback(() => {
    setDraftLabel(committedLabel)
    setIsEditing(true)
  }, [committedLabel])

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  useEffect(() => {
    if (isReadOnly) return
    return subscribeEditEdgeLabel(id, startEditing)
  }, [id, isReadOnly, startEditing])

  const routed = resolveRoutedEdgeGeometry(
    {
      id,
      lineType,
      label: committedLabel,
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    },
    routePlan
  )
  const {
    path: edgePath,
    sourceX: routedSourceX,
    sourceY: routedSourceY,
    targetX: routedTargetX,
    targetY: routedTargetY,
    labelX,
    labelY,
  } = routed

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (isReadOnly) return
    e.stopPropagation()
    startEditing()
  }

  const handleBlur = () => {
    setIsEditing(false)
    const trimmed = draftLabel.trim()
    if (trimmed !== committedLabel) {
      setEdges((eds) =>
        eds.map((edge) => {
          if (edge.id === id) {
            return { ...edge, data: { ...edge.data, label: trimmed } }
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
      setDraftLabel(committedLabel)
      setIsEditing(false)
    }
  }

  const dashArray = isAnimated && lineStyle === 'solid' ? '6 4' : DASH_MAP[lineStyle]
  const baseVisibleColor =
    strokeColor === 'var(--border-subtle)'
      ? 'color-mix(in srgb, var(--text-muted) 62%, var(--border-subtle))'
      : strokeColor
  const finalColor = selected
    ? 'var(--accent-primary)'
    : isHovered
      ? 'var(--text-primary)'
      : baseVisibleColor
  const renderedWidth = selected ? Math.max(baseStrokeWidth + 0.75, 2) : baseStrokeWidth

  const markerEndId = `${id}-end`
  const markerStartId = `${id}-start`
  const showEndMarker =
    arrowType === 'arrow' ||
    arrowType === 'both' ||
    arrowType === 'open' ||
    arrowType === 'dot'
  const showStartMarker = arrowType === 'both'

  return (
    <>
      <defs>
        {showEndMarker && (
          <marker
            id={markerEndId}
            markerWidth={arrowType === 'dot' ? '8' : '10'}
            markerHeight={arrowType === 'dot' ? '8' : '7'}
            refX={arrowType === 'dot' ? '5' : '9'}
            refY={arrowType === 'dot' ? '4' : '3.5'}
            orient="auto"
          >
            {arrowType === 'dot' ? (
              <circle cx="4" cy="4" r="3" fill={finalColor} />
            ) : arrowType === 'open' ? (
              <polyline
                points="0 0, 9 3.5, 0 7"
                fill="none"
                stroke={finalColor}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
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

      {/* Selection / hover halo */}
      {(selected || isHovered) && (
        <path
          d={edgePath}
          fill="none"
          stroke={selected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.22)'}
          strokeWidth={renderedWidth + 5}
          strokeOpacity={selected ? 0.16 : 0.08}
          strokeLinecap="round"
          pointerEvents="none"
        />
      )}

      {/* Visible edge path */}
      <path
        id={id}
        className="transition-[stroke,stroke-opacity,stroke-width] duration-150 cursor-pointer"
        d={edgePath}
        fill="none"
        stroke={finalColor}
        strokeWidth={renderedWidth}
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={selected || isHovered ? 1 : 0.9}
        markerEnd={showEndMarker ? `url(#${markerEndId})` : undefined}
        markerStart={showStartMarker ? `url(#${markerStartId})` : undefined}
        onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
      >
        {isAnimated && (
          <animate
            attributeName="stroke-dashoffset"
            from="20"
            to="0"
            dur="0.8s"
            repeatCount="indefinite"
          />
        )}
      </path>

      {/* Transparent wider hit path with explicit CSS stroke pointer-events */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ pointerEvents: 'stroke' }}
        className="react-flow__edge-interaction cursor-pointer"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
      />

      {/* Visual endpoint anchors indicating either end can be detached & reconnected */}
      {!isReadOnly && (selected || isHovered) && (
        <g pointerEvents="none">
          <circle
            cx={routedSourceX}
            cy={routedSourceY}
            r={5}
            fill="#0d1117"
            stroke="var(--accent-primary)"
            strokeWidth={1.75}
          />
          <circle
            cx={routedTargetX}
            cy={routedTargetY}
            r={5}
            fill="#0d1117"
            stroke="var(--accent-primary)"
            strokeWidth={1.75}
          />
        </g>
      )}

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: isEditing || Boolean(committedLabel) || isHovered || selected ? 'all' : 'none',
          }}
          className="flex items-center justify-center nodrag nopan"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {isEditing ? (
            <input
              ref={inputRef}
              className="bg-bg-surface border border-accent-primary/70 text-text-primary text-[11px] font-medium px-2 py-0.5 rounded-md outline-none min-w-[64px] max-w-[200px] shadow-lg text-center"
              value={draftLabel}
              placeholder="Label..."
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <div
              className={cn(
                'px-2 py-0.5 rounded-md text-[10px] font-medium transition-all select-none whitespace-nowrap',
                isReadOnly ? 'cursor-default' : 'cursor-pointer',
                committedLabel
                  ? cn(
                      'bg-[#0d1117]/95 border text-text-primary shadow-sm',
                      selected ? 'border-accent-primary/70' : 'border-white/[0.12]'
                    )
                  : cn(
                      'bg-[#0d1117]/80 border border-dashed border-white/[0.14] text-text-muted italic',
                      isHovered || selected ? 'opacity-75' : 'opacity-0'
                    )
              )}
              onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
            >
              {committedLabel || (isReadOnly ? '' : 'Add label')}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const CanvasEdge = React.memo(CanvasEdgeComponent)
