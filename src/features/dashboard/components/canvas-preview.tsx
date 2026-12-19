import React, { useMemo } from 'react'
import type { CanvasSnapshot } from '@/convex/lib/canvasSnapshot'
import { NODE_COLORS } from '@/lib/canvas/types'
import { cn } from '@/lib/utils'

interface CanvasPreviewProps {
  snapshot?: CanvasSnapshot | null
  compact?: boolean
  className?: string
}

function CanvasPreviewComponent({ snapshot, compact = false, className }: CanvasPreviewProps) {
  const gridStyle: React.CSSProperties = {
    backgroundImage: 'radial-gradient(circle, rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
    backgroundSize: compact ? '10px 10px' : '14px 14px',
  }

  const layout = useMemo(() => {
    if (!snapshot || !snapshot.nodes || snapshot.nodes.length === 0) return null

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    const nodeById = new Map<string, (typeof snapshot.nodes)[number]>()

    for (const node of snapshot.nodes) {
      nodeById.set(node.id, node)
      if (node.x < minX) minX = node.x
      if (node.x > maxX) maxX = node.x
      if (node.y < minY) minY = node.y
      if (node.y > maxY) maxY = node.y
    }

    const width = maxX - minX || 120
    const height = maxY - minY || 120
    return {
      minX,
      minY,
      scaleX: 100 / width,
      scaleY: 100 / height,
      nodeById,
    }
  }, [snapshot])

  if (!snapshot || !layout) {
    return (
      <div
        style={gridStyle}
        className={cn(
          'w-full h-full flex items-center justify-center bg-bg-base rounded-xl text-text-faint',
          className
        )}
      >
        {!compact && (
          <span className="text-[10px] font-mono tracking-wider uppercase opacity-55">
            Empty Canvas
          </span>
        )}
      </div>
    )
  }

  const { minX, minY, scaleX, scaleY, nodeById } = layout

  return (
    <div
      style={gridStyle}
      className={cn(
        'w-full h-full bg-bg-base rounded-xl overflow-hidden relative',
        className
      )}
    >
      <svg
        viewBox="-16 -16 132 132"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full"
      >
        {snapshot.edges.map((edge, i) => {
          const start = nodeById.get(edge.source)
          const end = nodeById.get(edge.target)
          if (!start || !end) return null

          return (
            <line
              key={i}
              x1={(start.x - minX) * scaleX}
              y1={(start.y - minY) * scaleY}
              x2={(end.x - minX) * scaleX}
              y2={(end.y - minY) * scaleY}
              stroke="rgba(142, 224, 234, 0.32)"
              strokeWidth={compact ? '1.6' : '1.2'}
              strokeLinecap="round"
            />
          )
        })}

        {snapshot.nodes.map((node, i) => {
          const cx = (node.x - minX) * scaleX
          const cy = (node.y - minY) * scaleY
          const palette = NODE_COLORS[node.color as keyof typeof NODE_COLORS] || NODE_COLORS.default
          const w = compact ? 10 : 12
          const h = compact ? 6.5 : 7.5

          if (node.shape === 'circle') {
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={compact ? '4.5' : '5'}
                fill={palette.fill}
                stroke={palette.text}
                strokeOpacity={0.7}
                strokeWidth="1"
              />
            )
          }

          return (
            <rect
              key={i}
              x={cx - w / 2}
              y={cy - h / 2}
              width={w}
              height={h}
              rx={node.shape === 'pill' ? h / 2 : 2}
              fill={palette.fill}
              stroke={palette.text}
              strokeOpacity={0.7}
              strokeWidth="0.9"
            />
          )
        })}
      </svg>
    </div>
  )
}

export const CanvasPreview = React.memo(CanvasPreviewComponent)
