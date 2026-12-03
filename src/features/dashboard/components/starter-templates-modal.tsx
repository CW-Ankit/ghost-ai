'use client'

import React, { useState, useMemo, useRef, useEffect, useId } from 'react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/ui/editor-button'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { GhostEmptySearch } from '@/components/illustrations'
import type { CanvasTemplate, TemplateComplexity } from '@/lib/templates'
import { NODE_COLORS, NodeShape } from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  LayoutTemplate,
  Maximize2,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'

const COMPLEXITY_LABELS: Record<TemplateComplexity, string> = {
  starter: 'Starter',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

interface NodeBox {
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
}

function getHandleAnchor(
  box: NodeBox,
  handle?: string
): { x: number; y: number; dir: 'top' | 'right' | 'bottom' | 'left' } {
  if (handle?.startsWith('top')) return { x: box.cx, y: box.y, dir: 'top' }
  if (handle?.startsWith('right')) return { x: box.x + box.w, y: box.cy, dir: 'right' }
  if (handle?.startsWith('bottom')) return { x: box.cx, y: box.y + box.h, dir: 'bottom' }
  if (handle?.startsWith('left')) return { x: box.x, y: box.cy, dir: 'left' }
  return { x: box.cx, y: box.cy, dir: 'bottom' }
}

function buildCurvedEdgePath(
  from: NodeBox,
  to: NodeBox,
  sourceHandle?: string,
  targetHandle?: string
): { d: string; midX: number; midY: number } {
  const start = getHandleAnchor(from, sourceHandle || 'bottom-source')
  const end = getHandleAnchor(to, targetHandle || 'top-target')

  const dx = Math.abs(end.x - start.x)
  const dy = Math.abs(end.y - start.y)
  const offset = Math.max(Math.min(Math.max(dx, dy) * 0.45, 72), 28)

  const dirVec = (dir: 'top' | 'right' | 'bottom' | 'left') => {
    if (dir === 'top') return { x: 0, y: -1 }
    if (dir === 'right') return { x: 1, y: 0 }
    if (dir === 'bottom') return { x: 0, y: 1 }
    return { x: -1, y: 0 }
  }

  const sv = dirVec(start.dir)
  const ev = dirVec(end.dir)
  const c1x = start.x + sv.x * offset
  const c1y = start.y + sv.y * offset
  const c2x = end.x + ev.x * offset
  const c2y = end.y + ev.y * offset

  const midX = 0.125 * start.x + 0.375 * c1x + 0.375 * c2x + 0.125 * end.x
  const midY = 0.125 * start.y + 0.375 * c1y + 0.375 * c2y + 0.125 * end.y

  return {
    d: `M ${start.x} ${start.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${end.x} ${end.y}`,
    midX,
    midY,
  }
}

function computeDiagramLayout(nodes: CanvasTemplate['nodes'], padding = 48) {
  if (!nodes || nodes.length === 0) {
    return {
      minX: 0,
      minY: 0,
      boxW: 100,
      boxH: 100,
      viewBox: '0 0 100 100',
      nodePositions: new Map<string, NodeBox>(),
    }
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  const positions = new Map<string, NodeBox>()

  nodes.forEach((n) => {
    const w = (n.style?.width as number) || 160
    const h = (n.style?.height as number) || 64
    const x = n.position.x
    const y = n.position.y

    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x + w > maxX) maxX = x + w
    if (y + h > maxY) maxY = y + h

    positions.set(n.id, {
      x,
      y,
      w,
      h,
      cx: x + w / 2,
      cy: y + h / 2,
    })
  })

  const boxX = minX - padding
  const boxY = minY - padding
  const boxW = Math.max(maxX - minX + padding * 2, 120)
  const boxH = Math.max(maxY - minY + padding * 2, 120)

  return {
    minX: boxX,
    minY: boxY,
    boxW,
    boxH,
    viewBox: `${boxX} ${boxY} ${boxW} ${boxH}`,
    nodePositions: positions,
  }
}

interface DiagramSvgProps {
  template: CanvasTemplate
  detailed?: boolean
  svgIdPrefix: string
}

function DiagramSvg({ template, detailed = false, svgIdPrefix }: DiagramSvgProps) {
  const { nodes, edges } = template
  const { viewBox, nodePositions } = useMemo(
    () => computeDiagramLayout(nodes, detailed ? 64 : 44),
    [nodes, detailed]
  )

  const shadowFilterId = `${svgIdPrefix}-depth-${template.slug}`
  const arrowId = `${svgIdPrefix}-arrow-${template.slug}`

  const renderShape = (node: (typeof nodes)[0]) => {
    const pos = nodePositions.get(node.id)
    if (!pos) return null
    const { x, y, w, h, cx, cy } = pos
    const colorKey = node.data?.color || 'default'
    const colors = NODE_COLORS[colorKey] || NODE_COLORS.default
    const shape = (node.data?.shape || 'rectangle') as NodeShape
    const rawLabel = node.data?.label || ''
    const maxChars = detailed ? 26 : 19
    const displayLabel =
      rawLabel.length > maxChars ? `${rawLabel.slice(0, maxChars - 1)}…` : rawLabel
    const fontSize = detailed ? '12' : '11'

    const commonStroke = 'rgba(255, 255, 255, 0.14)'

    switch (shape) {
      case 'circle': {
        const r = Math.min(w, h) / 2
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
            />
            <circle
              cx={cx}
              cy={cy}
              r={Math.max(r - 2, 1)}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel}
            </text>
          </g>
        )
      }
      case 'pill': {
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={h / 2}
              ry={h / 2}
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
            />
            <line
              x1={x + h * 0.45}
              y1={y + 1.5}
              x2={x + w - h * 0.45}
              y2={y + 1.5}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel}
            </text>
          </g>
        )
      }
      case 'diamond': {
        const points = `${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <polygon
              points={points}
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize={detailed ? '11' : '10.5'}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel.split('\n')[0] || ''}
            </text>
          </g>
        )
      }
      case 'cylinder': {
        const ry = 10
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <path
              d={`M ${x} ${y + ry} A ${w / 2} ${ry} 0 0 0 ${x + w} ${y + ry} v ${h - 2 * ry} A ${w / 2} ${ry} 0 0 1 ${x} ${y + h - ry} Z`}
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
            />
            <ellipse
              cx={cx}
              cy={y + ry}
              rx={w / 2}
              ry={ry}
              fill={colors.fill}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
            />
            <text
              x={cx}
              y={cy + 6}
              fill={colors.text}
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel}
            </text>
          </g>
        )
      }
      case 'hexagon': {
        const offset = w * 0.16
        const pts = `${x + offset},${y} ${x + w - offset},${y} ${x + w},${cy} ${x + w - offset},${y + h} ${x + offset},${y + h} ${x},${cy}`
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <polygon
              points={pts}
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel}
            </text>
          </g>
        )
      }
      case 'rectangle':
      default: {
        return (
          <g key={node.id} filter={`url(#${shadowFilterId})`}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx="10"
              ry="10"
              fill={colors.fill}
              stroke={commonStroke}
              strokeWidth="1.75"
            />
            <line
              x1={x + 12}
              y1={y + 1.5}
              x2={x + w - 12}
              y2={y + 1.5}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              className="select-none pointer-events-none font-sans"
            >
              {displayLabel}
            </text>
          </g>
        )
      }
    }
  }

  return (
    <svg viewBox={viewBox} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
      <defs>
        <filter id={shadowFilterId} x="-18%" y="-18%" width="136%" height="146%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.65" />
          <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#7ecbd4" floodOpacity="0.12" />
        </filter>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="rgba(142, 224, 234, 0.72)" />
        </marker>
      </defs>

      {edges.map((edge) => {
        const from = nodePositions.get(edge.source)
        const to = nodePositions.get(edge.target)
        if (!from || !to) return null

        const { d, midX, midY } = buildCurvedEdgePath(
          from,
          to,
          edge.sourceHandle ?? undefined,
          edge.targetHandle ?? undefined
        )
        const edgeLabel = typeof edge.data?.label === 'string' ? edge.data.label : ''

        return (
          <g key={edge.id}>
            <path
              d={d}
              fill="none"
              stroke="rgba(142, 224, 234, 0.34)"
              strokeWidth={detailed ? '2.2' : '1.8'}
              strokeLinecap="round"
              markerEnd={`url(#${arrowId})`}
            />
            {detailed && edgeLabel && (
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x={-Math.min(edgeLabel.length * 3.6 + 10, 72)}
                  y={-10}
                  width={Math.min(edgeLabel.length * 7.2 + 20, 144)}
                  height={20}
                  rx={6}
                  fill="#0b121b"
                  stroke="rgba(126, 203, 212, 0.25)"
                  strokeWidth="1"
                />
                <text
                  x={0}
                  y={3.5}
                  fill="#c0c8d4"
                  fontSize="9.5"
                  fontWeight="500"
                  textAnchor="middle"
                  className="select-none pointer-events-none font-mono"
                >
                  {edgeLabel.length > 18 ? `${edgeLabel.slice(0, 16)}…` : edgeLabel}
                </text>
              </g>
            )}
          </g>
        )
      })}

      {nodes.map((node) => renderShape(node))}
    </svg>
  )
}

function TemplateThumbnail({ template }: { template: CanvasTemplate }) {
  const uid = useId().replace(/:/g, '')

  return (
    <div
      className={cn(
        'relative w-full h-44 rounded-xl overflow-hidden flex items-center justify-center p-2.5',
        'bg-[linear-gradient(180deg,var(--bg-shell-deep)_0%,var(--bg-shell)_100%)]',
        'border border-white/[0.08] group-hover:border-accent-primary/30 transition-all duration-300',
        'shadow-[inset_0_16px_32px_-16px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_-16px_rgba(0,0,0,0.9)]'
      )}
    >
      {/* Dot-matrix studio floor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* Ambient radial depth glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-75 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(0, 200, 212, 0.085), transparent 72%)',
        }}
      />

      {/* Elevated miniature blueprint layer */}
      <div className="relative z-10 w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.035] group-hover:-translate-y-0.5">
        <DiagramSvg template={template} detailed={false} svgIdPrefix={`thumb-${uid}`} />
      </div>

      {/* Top glass sheen & bottom depth vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 bg-[linear-gradient(180deg,rgba(255,255,255,0.045)_0%,transparent_28%,rgba(5,8,13,0.42)_100%)]"
      />
    </div>
  )
}

function InteractiveTemplatePreview({ template }: { template: CanvasTemplate }) {
  const uid = useId().replace(/:/g, '')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOrigin.current) return
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
    })
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    setIsDragging(false)
    dragOrigin.current = null
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.12 : -0.12
    setZoom((prev) => Math.min(2.4, Math.max(0.55, Number((prev + delta).toFixed(2)))))
  }

  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div className="relative flex-1 min-h-0 flex flex-col gap-3">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={cn(
          'relative flex-1 min-h-0 rounded-2xl overflow-hidden select-none',
          'bg-[linear-gradient(180deg,var(--bg-shell-deep)_0%,var(--bg-shell)_100%)] border border-white/[0.08]',
          'shadow-[inset_0_20px_44px_-18px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)]',
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-75"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(0, 200, 212, 0.08), transparent 72%)',
          }}
        />

        <div
          className="relative z-10 w-full h-full p-6 transition-transform duration-75 ease-out"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <DiagramSvg template={template} detailed={true} svgIdPrefix={`preview-${uid}`} />
        </div>

        {/* Floating Zoom / Fit Controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-shell/90 backdrop-blur-xl border border-white/[0.08] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.9)]"
        >
          <EditorButton
            tone="ghost3d"
            size="icon-sm"
            aria-label="Zoom out preview"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.2).toFixed(2))))}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </EditorButton>
          <span className="px-1.5 text-[11px] font-mono text-text-secondary tabular-nums min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <EditorButton
            tone="ghost3d"
            size="icon-sm"
            aria-label="Zoom in preview"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </EditorButton>
          <div className="w-px h-4 bg-white/[0.08] mx-0.5" />
          <EditorButton
            tone="ghost3d"
            size="icon-sm"
            aria-label="Reset preview view"
            onClick={resetView}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </EditorButton>
        </div>

        <div className="pointer-events-none absolute bottom-3 right-3 z-20 px-2.5 py-1 rounded-lg bg-black/45 border border-white/[0.06] text-[10px] font-mono text-text-muted">
          Drag to pan · Scroll to zoom
        </div>
      </div>

      {/* Concise Architecture Overview Footer */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 pt-1">
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs text-text-secondary leading-relaxed">
            {template.useCase || template.description}
          </p>
          {template.tags && template.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {template.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.04] text-text-muted border border-white/[0.06]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

interface StarterTemplatesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectTemplate: (template: CanvasTemplate) => void | Promise<void>
  hasExistingNodes?: boolean
  mode?: 'apply' | 'create'
  initialTemplate?: CanvasTemplate | null
  onDismissInitialTemplate?: () => void
}

export function StarterTemplatesModal({
  open,
  onOpenChange,
  onSelectTemplate,
  hasExistingNodes = false,
  mode = 'apply',
  initialTemplate = null,
  onDismissInitialTemplate,
}: StarterTemplatesModalProps) {
  const [search, setSearch] = useState('')
  const [searchExpanded, setSearchExpanded] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [previewTemplate, setPreviewTemplate] = useState<CanvasTemplate | null>(null)
  const [pendingTemplate, setPendingTemplate] = useState<CanvasTemplate | null>(null)
  const [applyingSlug, setApplyingSlug] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const dbTemplates = useQuery(api.templates.list, {})
  const templates = useMemo(() => (dbTemplates ?? []) as CanvasTemplate[], [dbTemplates])
  const isLoading = dbTemplates === undefined

  const activePending =
    pendingTemplate ?? (open && mode === 'apply' && hasExistingNodes ? initialTemplate : null)

  // Capture Ctrl/Cmd+K or "/" while modal is open so search expands in-place
  useEffect(() => {
    if (!open || previewTemplate) return
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable

      const isModK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      const isSlash = event.key === '/' && !isInput

      if (isModK || isSlash) {
        event.preventDefault()
        event.stopPropagation()
        setSearchExpanded(true)
        requestAnimationFrame(() => {
          searchInputRef.current?.focus()
          searchInputRef.current?.select()
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [open, previewTemplate])

  const expandSearch = () => {
    setSearchExpanded(true)
    requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
  }

  const categories = useMemo(() => {
    const cats = new Set(templates.map((t) => t.category))
    return ['All', ...Array.from(cats)]
  }, [templates])

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return templates.filter((t) => {
      const matchesCategory = selectedCategory === 'All' || t.category === selectedCategory
      if (!matchesCategory) return false
      if (!q) return true

      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.useCase ?? '').toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.tags ?? []).some((tag) => tag.toLowerCase().includes(q)) ||
        t.nodes.some((n) => (n.data?.label || '').toLowerCase().includes(q))
      )
    })
  }, [templates, search, selectedCategory])

  const runSelection = async (template: CanvasTemplate) => {
    try {
      setApplyingSlug(template.slug)
      await onSelectTemplate(template)
      setPreviewTemplate(null)
      onOpenChange(false)
    } finally {
      setApplyingSlug(null)
    }
  }

  const handleApply = (template: CanvasTemplate) => {
    if (mode === 'apply' && hasExistingNodes) {
      setPendingTemplate(template)
    } else {
      void runSelection(template)
    }
  }

  const dismissPending = () => {
    setPendingTemplate(null)
    onDismissInitialTemplate?.()
  }

  const confirmApply = () => {
    if (activePending) {
      const target = activePending
      dismissPending()
      void runSelection(target)
    }
  }

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPreviewTemplate(null)
      setSearchExpanded(false)
      // Also drop the search text and category filter so reopening the modal
      // always starts from the full, unfiltered template list.
      setSearch('')
      setSelectedCategory('All')
    }
    onOpenChange(nextOpen)
  }

  const actionLabel = (isBusy: boolean) => {
    if (mode === 'create') return isBusy ? 'Creating...' : 'Create Project'
    return isBusy ? 'Loading...' : 'Use Template'
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          showCloseButton
          className="sm:max-w-5xl max-w-5xl h-[84vh] max-h-[84vh] overflow-hidden"
        >
          {previewTemplate ? (
            <>
              <DialogHeader className="pb-4 border-b border-white/[0.06] pr-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <EditorButton
                      tone="socket"
                      size="sm"
                      onClick={() => setPreviewTemplate(null)}
                      className="px-2.5 shrink-0"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </EditorButton>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <DialogTitle className="text-lg font-semibold truncate">
                        {previewTemplate.name}
                      </DialogTitle>
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.04] text-text-muted border border-white/[0.08] shrink-0">
                        {COMPLEXITY_LABELS[previewTemplate.complexity] ||
                          previewTemplate.complexity}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent-primary-dim text-accent-primary border border-accent-primary/25 shrink-0">
                        {previewTemplate.category}
                      </span>
                    </div>
                  </div>

                  <EditorButton
                    tone="primary"
                    size="sm"
                    disabled={Boolean(applyingSlug)}
                    onClick={() => handleApply(previewTemplate)}
                    className="px-4 shrink-0"
                  >
                    {actionLabel(applyingSlug === previewTemplate.slug)}
                  </EditorButton>
                </div>
              </DialogHeader>

              <InteractiveTemplatePreview template={previewTemplate} />
            </>
          ) : (
            <>
              {/* Header with Heading on Left & Expandable Main-Nav Search Bar on Right */}
              <DialogHeader className="pb-4 border-b border-white/[0.06] pr-10">
                <div className="relative flex items-center justify-between gap-3 min-h-[40px]">
                  {!searchExpanded && (
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] text-accent-primary ring-1 ring-white/10">
                        <LayoutTemplate className="h-5 w-5" />
                      </div>
                      <DialogTitle className="text-lg font-semibold truncate">
                        Starter Blueprints
                      </DialogTitle>
                    </div>
                  )}

                  {/* Main-Nav Style Search Bar (compact trigger on right -> expands full width) */}
                  <div
                    className={cn(
                      'relative flex items-center h-10 rounded-2xl transition-all duration-200 ease-out',
                      searchExpanded
                        ? 'w-full bg-elevated shadow-[0_12px_32px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]'
                        : 'w-44 sm:w-64 shrink-0 bg-black/35 shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.05)] hover:bg-black/45 cursor-text'
                    )}
                    onClick={() => {
                      if (!searchExpanded) expandSearch()
                    }}
                  >
                    <Search className="pointer-events-none ml-3.5 h-4 w-4 text-text-muted shrink-0" />

                    <input
                      ref={searchInputRef}
                      type="text"
                      aria-label="Search starter blueprints"
                      value={search}
                      onFocus={() => setSearchExpanded(true)}
                      onBlur={() => {
                        if (!search.trim()) {
                          setSearchExpanded(false)
                        }
                      }}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          if (search) {
                            setSearch('')
                          } else {
                            setSearchExpanded(false)
                            searchInputRef.current?.blur()
                          }
                        }
                      }}
                      placeholder={
                        searchExpanded
                          ? 'Search blueprints, services, or tags...'
                          : 'Search blueprints...'
                      }
                      title="Search template names, services, and tags"
                      className="flex-1 min-w-0 h-full bg-transparent px-3 text-sm text-text-primary placeholder:text-text-muted outline-none"
                    />

                    <div className="flex items-center gap-1 pr-2.5 shrink-0">
                      {search ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSearch('')
                            searchInputRef.current?.focus()
                          }}
                          aria-label="Clear search"
                          className="rounded-lg p-1 text-text-muted hover:text-text-primary hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : searchExpanded ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSearchExpanded(false)
                            searchInputRef.current?.blur()
                          }}
                          aria-label="Collapse search"
                          className="rounded-lg px-1.5 py-0.5 text-[10px] font-mono text-text-muted hover:text-text-primary hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          ESC
                        </button>
                      ) : (
                        <kbd className="pointer-events-none hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/[0.06] font-mono text-[10px] text-text-muted">
                          Ctrl K
                        </kbd>
                      )}
                    </div>
                  </div>
                </div>
              </DialogHeader>

              {/* Category Filter Strip with Custom Scrollbar */}
              <GhostScrollArea
                orientation="horizontal"
                className="shrink-0"
                viewportClassName="pb-2"
              >
                <div className="flex items-center gap-1.5 w-max">
                  {categories.map((cat) => (
                    <EditorButton
                      key={cat}
                      tone={selectedCategory === cat ? 'primarySoft' : 'socket'}
                      size="sm"
                      onClick={() => setSelectedCategory(cat)}
                      className="text-xs px-3 shrink-0"
                    >
                      {cat}
                    </EditorButton>
                  ))}
                </div>
              </GhostScrollArea>

              {/* Templates Grid with Custom Scrollbar */}
              <GhostScrollArea
                orientation="vertical"
                className="flex-1 min-h-0"
                viewportClassName="pr-3 py-1"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-1">
                  {isLoading &&
                    Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-3"
                      >
                        <div className="space-y-2">
                          <div className="h-5 w-1/2 rounded-md bg-white/[0.06] animate-pulse" />
                          <div className="h-3.5 w-full rounded-md bg-white/[0.04] animate-pulse" />
                          <div className="h-44 w-full rounded-xl bg-white/[0.04] animate-pulse" />
                        </div>
                        <div className="h-8 w-full rounded-xl bg-white/[0.04] animate-pulse" />
                      </div>
                    ))}

                  {!isLoading &&
                    filteredTemplates.map((template) => {
                      const isBusy = applyingSlug === template.slug
                      return (
                        <div
                          key={template.slug}
                          className="flex flex-col justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-accent-primary/45 transition-all group"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <h3 className="font-semibold text-text-primary group-hover:text-accent-primary transition-colors text-base truncate">
                                {template.name}
                              </h3>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.04] text-text-muted border border-white/[0.08]">
                                  {COMPLEXITY_LABELS[template.complexity] || template.complexity}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent-primary-dim text-accent-primary border border-accent-primary/25">
                                  {template.category}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs text-text-secondary mb-3 line-clamp-2">
                              {template.description}
                            </p>
                            <TemplateThumbnail template={template} />
                            {template.tags && template.tags.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {template.tags.slice(0, 4).map((tag) => (
                                  <span
                                    key={tag}
                                    className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.03] text-text-muted border border-white/[0.06]"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                            <EditorButton
                              tone="socket"
                              size="sm"
                              onClick={() => setPreviewTemplate(template)}
                              className="px-3.5"
                            >
                              <Eye className="h-3.5 w-3.5 text-accent-primary" />
                              Preview
                            </EditorButton>
                            <EditorButton
                              tone="primary"
                              size="sm"
                              disabled={Boolean(applyingSlug)}
                              onClick={() => handleApply(template)}
                              className="px-4"
                            >
                              {actionLabel(isBusy)}
                            </EditorButton>
                          </div>
                        </div>
                      )
                    })}

                  {!isLoading && filteredTemplates.length === 0 && (
                    <div className="col-span-full py-12 flex flex-col items-center justify-center text-center text-text-muted space-y-2">
                      <GhostEmptySearch size="md" theme="dark" className="mb-2" />
                      <p className="text-sm">
                        {templates.length === 0
                          ? 'No templates available.'
                          : `No matches for "${search}". Try another search.`}
                      </p>
                    </div>
                  )}
                </div>
              </GhostScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Overwriting */}
      <Dialog open={Boolean(activePending)} onOpenChange={(isOpen) => !isOpen && dismissPending()}>
        <DialogContent showCloseButton className="sm:max-w-[440px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-state-warning/10 text-state-warning ring-1 ring-state-warning/20">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Replace canvas?
              </DialogTitle>
              <DialogDescription className="text-text-muted text-xs mt-1">
                This replaces the current canvas with &quot;{activePending?.name}&quot;.
              </DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={dismissPending}>
              Cancel
            </EditorButton>
            <EditorButton tone="destructive" size="md" onClick={confirmApply}>
              Replace canvas
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
