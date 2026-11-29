'use client'

import React, { useState, useMemo } from 'react'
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
import { EditorButton } from './editor-button'
import { Input } from '@/components/ui/input'
import type { CanvasTemplate, TemplateComplexity } from '@/lib/templates'
import { NODE_COLORS, NodeShape } from '@/types/canvas'
import { Search, Sparkles, LayoutTemplate, AlertTriangle, Plus } from 'lucide-react'

const COMPLEXITY_LABELS: Record<TemplateComplexity, string> = {
  starter: 'Starter',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

interface TemplatePreviewProps {
  template: CanvasTemplate
}

function TemplatePreview({ template }: TemplatePreviewProps) {
  const { nodes, edges } = template

  const { viewBox, nodePositions } = useMemo(() => {
    if (!nodes || nodes.length === 0) {
      return { viewBox: '0 0 100 100', nodePositions: new Map() }
    }

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    const positions = new Map<
      string,
      { x: number; y: number; w: number; h: number; cx: number; cy: number }
    >()

    nodes.forEach((n) => {
      const w = (n.style?.width as number) || 160
      const h = (n.style?.height as number) || 60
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

    const padding = 44
    const boxX = minX - padding
    const boxY = minY - padding
    const boxW = Math.max(maxX - minX + padding * 2, 100)
    const boxH = Math.max(maxY - minY + padding * 2, 100)

    return {
      viewBox: `${boxX} ${boxY} ${boxW} ${boxH}`,
      nodePositions: positions,
    }
  }, [nodes])

  const renderShape = (node: (typeof nodes)[0]) => {
    const pos = nodePositions.get(node.id)
    if (!pos) return null
    const { x, y, w, h, cx, cy } = pos
    const colorKey = node.data?.color || 'default'
    const colors = NODE_COLORS[colorKey] || NODE_COLORS.default
    const shape = (node.data?.shape || 'rectangle') as NodeShape
    const rawLabel = node.data?.label || ''
    const displayLabel = rawLabel.length > 20 ? `${rawLabel.slice(0, 18)}…` : rawLabel

    switch (shape) {
      case 'circle': {
        const r = Math.min(w, h) / 2
        return (
          <g key={node.id}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize="11"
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
          <g key={node.id}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={h / 2}
              ry={h / 2}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize="11"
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
          <g key={node.id}>
            <polygon
              points={points}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize="10.5"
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
          <g key={node.id}>
            <path
              d={`M ${x} ${y + ry} A ${w / 2} ${ry} 0 0 0 ${x + w} ${y + ry} v ${h - 2 * ry} A ${w / 2} ${ry} 0 0 1 ${x} ${y + h - ry} Z`}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <ellipse
              cx={cx}
              cy={y + ry}
              rx={w / 2}
              ry={ry}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 6}
              fill={colors.text}
              fontSize="11"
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
          <g key={node.id}>
            <polygon
              points={pts}
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize="11"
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
          <g key={node.id}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx="8"
              ry="8"
              fill={colors.fill}
              stroke="var(--border-default)"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 4}
              fill={colors.text}
              fontSize="11"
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
    <div className="w-full h-44 bg-bg-base/70 rounded-xl border border-border-subtle overflow-hidden flex items-center justify-center p-2">
      <svg viewBox={viewBox} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker
            id={`arrow-${template.id}`}
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--color-slate-500, #64748b)" />
          </marker>
        </defs>

        {edges.map((edge) => {
          const from = nodePositions.get(edge.source)
          const to = nodePositions.get(edge.target)
          if (!from || !to) return null

          return (
            <line
              key={edge.id}
              x1={from.cx}
              y1={from.cy}
              x2={to.cx}
              y2={to.cy}
              stroke="var(--border-default)"
              strokeWidth="2"
              strokeDasharray="4 4"
              markerEnd={`url(#arrow-${template.id})`}
            />
          )
        })}

        {nodes.map((node) => renderShape(node))}
      </svg>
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
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [pendingTemplate, setPendingTemplate] = useState<CanvasTemplate | null>(null)
  const [applyingSlug, setApplyingSlug] = useState<string | null>(null)

  const dbTemplates = useQuery(api.templates.list, {})
  const templates = useMemo(() => (dbTemplates ?? []) as CanvasTemplate[], [dbTemplates])
  const isLoading = dbTemplates === undefined

  const activePending =
    pendingTemplate ??
    (open && mode === 'apply' && hasExistingNodes ? initialTemplate : null)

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

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton
          className="sm:max-w-5xl max-w-5xl h-[84vh] max-h-[84vh] overflow-hidden"
        >
          <DialogHeader className="pb-4 border-b border-white/[0.06] pr-8">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(180deg,#15303d_0%,#0c1f28_100%)] text-[#8ee0ea] ring-1 ring-white/10">
                <LayoutTemplate className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold">Starter Blueprints</DialogTitle>
                <DialogDescription className="text-text-muted text-xs mt-0.5">
                  {mode === 'create'
                    ? 'Pick a production-grade architecture blueprint to spin up a new project immediately.'
                    : 'Skip the blank-canvas stare — drop in a ready-made system and make it yours.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Search & Category Filter */}
          <div className="flex flex-col gap-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
              <Input
                placeholder="Search blueprints, services, or tags (e.g. rag, kafka, fintech, iot)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 bg-bg-base/85 border-white/[0.09] text-text-primary placeholder:text-text-faint rounded-xl text-sm focus-visible:border-accent-primary/65"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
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
          </div>

          {/* Templates Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 py-1 grid grid-cols-1 md:grid-cols-2 gap-4">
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
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#12303b]/60 text-[#8ee0ea] border border-[#7ecbd4]/25">
                            {template.category}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-text-secondary mb-3 line-clamp-2">
                        {template.description}
                      </p>
                      <TemplatePreview template={template} />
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

                    <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                      <span className="text-xs text-text-muted">
                        {template.nodes.length} nodes · {template.edges.length} edges
                      </span>
                      <EditorButton
                        tone="primary"
                        size="sm"
                        disabled={Boolean(applyingSlug)}
                        onClick={() => handleApply(template)}
                        className="px-4"
                      >
                        {mode === 'create' ? (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            {isBusy ? 'Creating...' : 'Create Project'}
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            {isBusy ? 'Loading...' : 'Use Template'}
                          </>
                        )}
                      </EditorButton>
                    </div>
                  </div>
                )
              })}

            {!isLoading && filteredTemplates.length === 0 && (
              <div className="col-span-full py-12 text-center text-text-muted space-y-2">
                <p className="text-sm">
                  {templates.length === 0
                    ? 'No starter blueprints found in the database yet.'
                    : `Nothing matched "${search}" — try another keyword or browse all.`}
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Overwriting */}
      <Dialog
        open={Boolean(activePending)}
        onOpenChange={(isOpen) => !isOpen && dismissPending()}
      >
        <DialogContent showCloseButton className="sm:max-w-[440px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/20">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">Wipe the Current Canvas?</DialogTitle>
              <DialogDescription className="text-text-muted text-xs mt-1">
                Dropping in &quot;{activePending?.name}&quot; clears whatever&apos;s on the board
                right now. Sure you want a fresh slate?
              </DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter>
            <EditorButton
              tone="socket"
              size="md"
              onClick={dismissPending}
            >
              Never Mind
            </EditorButton>
            <EditorButton
              tone="destructive"
              size="md"
              onClick={confirmApply}
            >
              Yep, Replace It
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
