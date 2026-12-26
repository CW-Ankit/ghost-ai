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
    backgroundImage: 'radial-gradient(circle, rgba(229, 229, 229, 0.06) 1px, transparent 1px)',
    backgroundSize: compact ? '10px 10px' : '16px 16px',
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

    const spanX = maxX - minX
    const spanY = maxY - minY
    const width = spanX || 120
    const height = spanY || 120
    return {
      minX,
      minY,
      centerX: spanX === 0,
      centerY: spanY === 0,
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
          'w-full h-full flex items-center justify-center bg-bg-shell-deep rounded-xl text-text-faint',
          className
        )}
      >
        {!compact && (
          <span className="text-[11px] font-medium text-text-faint/70">
            Blank canvas
          </span>
        )}
      </div>
    )
  }

  const { minX, minY, centerX, centerY, scaleX, scaleY, nodeById } = layout
  const toX = (x: number) => (centerX ? 50 : (x - minX) * scaleX)
  const toY = (y: number) => (centerY ? 50 : (y - minY) * scaleY)

  return (
    <div
      style={gridStyle}
      className={cn(
        'w-full h-full bg-bg-shell-deep rounded-xl overflow-hidden relative',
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
              x1={toX(start.x)}
              y1={toY(start.y)}
              x2={toX(end.x)}
              y2={toY(end.y)}
              stroke="rgba(229, 229, 229, 0.22)"
              strokeWidth={compact ? '1.6' : '1.15'}
              strokeLinecap="round"
            />
          )
        })}

        {snapshot.nodes.map((node, i) => {
          const cx = toX(node.x)
          const cy = toY(node.y)
          const palette = NODE_COLORS[node.color as keyof typeof NODE_COLORS] || NODE_COLORS.default
          const w = compact ? 11 : 13
          const h = compact ? 7 : 8

          if (node.shape === 'circle') {
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={compact ? '4.5' : '5'}
                fill={palette.fill}
                stroke={palette.text}
                strokeOpacity={0.78}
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
              strokeOpacity={0.78}
              strokeWidth="0.95"
            />
          )
        })}
      </svg>
    </div>
  )
}

export const CanvasPreview = React.memo(CanvasPreviewComponent)
