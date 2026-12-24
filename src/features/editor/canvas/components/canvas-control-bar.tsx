'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Undo2,
  Redo2,
  Download,
  Image as ImageIcon,
  FileCode2,
  Copy,
  Braces,
  Loader2,
  Workflow,
  MessageSquare,
  MessageSquarePlus,
} from 'lucide-react'
import { useReactFlow, useViewport } from '@xyflow/react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { EditorButton } from '@/components/ui/editor-button'
import { useAppSettings } from '@/hooks/use-app-settings'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import {
  copyCanvasMermaidToClipboard,
  copyCanvasPngToClipboard,
  exportCanvasToJson,
  exportCanvasToMermaid,
  exportCanvasToPng,
  exportCanvasToSvg,
} from '../lib/canvas-export'

interface CanvasControlBarProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onFitView: () => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  isReadOnly?: boolean
  projectName?: string
  onAutoLayout?: () => void
  showComments?: boolean
  isPlacingComment?: boolean
  commentCount?: number
  onToggleComments?: () => void
  onStartPlaceComment?: () => void
  showResolvedComments?: boolean
  onToggleResolvedComments?: () => void
}

const ZOOM_PRESETS = [0.5, 1, 1.5, 2] as const

export function CanvasControlBar({
  onZoomIn,
  onZoomOut,
  onFitView,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  isReadOnly = false,
  projectName,
  onAutoLayout,
  showComments = true,
  isPlacingComment = false,
  commentCount = 0,
  onToggleComments,
  onStartPlaceComment,
  showResolvedComments = false,
  onToggleResolvedComments,
}: CanvasControlBarProps) {
  const { zoom } = useViewport()
  const { zoomTo, fitView, getNodes, getEdges } = useReactFlow<CanvasNode, CanvasEdge>()
  const { settings } = useAppSettings()
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)

  const zoomPercent = Math.round(zoom * 100)
  const safeFileBase = (projectName || 'canvas').trim().replace(/[^\w\- ]+/g, '') || 'canvas'

  useEffect(() => {
    if (!zoomMenuOpen && !exportMenuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setZoomMenuOpen(false)
        setExportMenuOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomMenuOpen(false)
        setExportMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [zoomMenuOpen, exportMenuOpen])

  const handleFitSelection = () => {
    const selected = getNodes().filter((n) => n.selected)
    if (selected.length > 0) {
      fitView({ nodes: selected, duration: 280, padding: 0.35 })
    } else {
      onFitView()
    }
    setZoomMenuOpen(false)
  }

  const runExport = async (action: 'png' | 'svg' | 'copy' | 'json' | 'mermaid' | 'mermaid-copy') => {
    setExportMenuOpen(false)
    const nodes = getNodes()
    const edges = getEdges()

    if (action === 'json') {
      exportCanvasToJson(nodes, edges, `${safeFileBase}.json`)
      toast.success('Canvas JSON exported')
      return
    }
    if (action === 'mermaid') {
      exportCanvasToMermaid(nodes, edges, `${safeFileBase}.mmd`)
      toast.success('Mermaid diagram exported')
      return
    }
    if (action === 'mermaid-copy') {
      try {
        await copyCanvasMermaidToClipboard(nodes, edges)
        toast.success('Mermaid syntax copied to clipboard')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not copy Mermaid syntax')
      }
      return
    }

    setExporting(true)
    try {
      if (action === 'png') {
        await exportCanvasToPng(`${safeFileBase}.png`, { nodes })
        toast.success('PNG exported')
      } else if (action === 'svg') {
        await exportCanvasToSvg(`${safeFileBase}.svg`, { nodes })
        toast.success('SVG exported')
      } else {
        await copyCanvasPngToClipboard({ nodes })
        toast.success('PNG copied to clipboard')
      }
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      ref={barRef}
      data-canvas-chrome="true"
      className="relative flex flex-wrap items-center gap-2"
    >
      {/* Excalidraw-style Zoom Capsule */}
      <div className="relative flex items-center gap-0.5 p-1 bg-bg-surface/92 backdrop-blur-xl rounded-xl shadow-xl">
        <EditorButton
          tone="socket"
          size="icon-sm"
          onClick={onZoomOut}
          aria-label="Zoom Out"
          title="Zoom Out (-)"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </EditorButton>
        <button
          type="button"
          onClick={() => {
            setZoomMenuOpen((v) => !v)
            setExportMenuOpen(false)
          }}
          title="Zoom presets (Ctrl+0 for 100%)"
          className="min-w-[46px] h-7 px-1.5 text-[11px] font-mono text-text-secondary hover:text-text-primary hover:bg-white/[0.06] rounded-md transition-colors"
        >
          {zoomPercent}%
        </button>
        <EditorButton
          tone="socket"
          size="icon-sm"
          onClick={onZoomIn}
          aria-label="Zoom In"
          title="Zoom In (+)"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </EditorButton>
        <div className="h-4 w-px bg-white/[0.08] mx-0.5" />
        <EditorButton
          tone="socket"
          size="icon-sm"
          onClick={onFitView}
          aria-label="Fit View"
          title="Fit all elements (Shift+1)"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </EditorButton>

        {zoomMenuOpen && (
          <div className="absolute bottom-full left-0 mb-2 w-44 p-1 bg-bg-surface/95 backdrop-blur-2xl rounded-xl shadow-2xl z-50">
            {ZOOM_PRESETS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => {
                  zoomTo(level, { duration: 240 })
                  setZoomMenuOpen(false)
                }}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left',
                  Math.round(zoom * 100) === level * 100
                    ? 'bg-accent-primary-dim text-accent-primary-text'
                    : 'text-text-primary hover:bg-white/[0.06]'
                )}
              >
                <span>{level * 100}%</span>
                {level === 1 && <kbd className="text-[10px] font-mono text-text-faint">Ctrl+0</kbd>}
              </button>
            ))}
            <div className="h-px bg-white/[0.08] my-1 mx-1.5" />
            <button
              type="button"
              onClick={() => {
                onFitView()
                setZoomMenuOpen(false)
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <span>Fit all</span>
              <kbd className="text-[10px] font-mono text-text-faint">Shift+1</kbd>
            </button>
            <button
              type="button"
              onClick={handleFitSelection}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <span>Fit selection</span>
              <kbd className="text-[10px] font-mono text-text-faint">Shift+2</kbd>
            </button>
          </div>
        )}
      </div>

      {/* Undo / Redo Capsule */}
      {!isReadOnly && (
        <div className="flex items-center gap-0.5 p-1 bg-bg-surface/92 backdrop-blur-xl rounded-xl shadow-xl">
          <EditorButton
            tone="socket"
            size="icon-sm"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </EditorButton>
          <EditorButton
            tone="socket"
            size="icon-sm"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </EditorButton>
        </div>
      )}

      {/* Comments Capsule */}
      {onToggleComments && (
        <div className="flex items-center gap-0.5 p-1 bg-bg-surface/92 backdrop-blur-xl rounded-xl shadow-xl">
          <EditorButton
            tone="socket"
            size="icon-sm"
            onClick={onToggleComments}
            aria-label={showComments ? 'Hide comments' : 'Show comments'}
            title={
              commentCount > 0
                ? `${showComments ? 'Hide' : 'Show'} comments (${commentCount} open)`
                : showComments
                  ? 'Hide comments'
                  : 'Show comments'
            }
            className={cn('relative', showComments && 'bg-white/[0.10] text-text-primary')}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            {commentCount > 0 && (
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 h-3.5 min-w-3.5 rounded-md bg-accent-primary px-0.5 text-[9px] font-semibold leading-[14px] text-primary-foreground">
                {commentCount > 9 ? '9+' : commentCount}
              </span>
            )}
          </EditorButton>
          {!isReadOnly && onStartPlaceComment && (
            <EditorButton
              tone="socket"
              size="icon-sm"
              onClick={onStartPlaceComment}
              aria-label="Add pinned comment"
              title="Add pinned comment"
              className={cn(isPlacingComment && 'bg-accent-primary text-primary-foreground')}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
            </EditorButton>
          )}
          {showComments && onToggleResolvedComments && (
            <button
              type="button"
              onClick={onToggleResolvedComments}
              title={showResolvedComments ? 'Hide resolved comments' : 'Show resolved comments'}
              className={cn(
                'h-7 px-1.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer',
                showResolvedComments
                  ? 'bg-white/[0.10] text-text-primary'
                  : 'text-text-faint hover:text-text-secondary hover:bg-white/[0.05]'
              )}
            >
              {showResolvedComments ? 'All' : 'Open'}
            </button>
          )}
        </div>
      )}

      {/* Layout & Export Capsule */}
      <div className="relative flex items-center gap-0.5 p-1 bg-bg-surface/92 backdrop-blur-xl rounded-xl shadow-xl">
        {!isReadOnly && onAutoLayout && (
          <>
            <EditorButton
              tone="socket"
              size="icon-sm"
              onClick={onAutoLayout}
              aria-label="Tidy graph layout (Ctrl+Shift+L)"
              title="Tidy graph layout (Ctrl+Shift+L)"
            >
              <Workflow className="h-3.5 w-3.5" />
            </EditorButton>
            <div className="h-4 w-px bg-white/[0.08] mx-0.5" />
          </>
        )}
        <EditorButton
          tone="socket"
          size="icon-sm"
          disabled={exporting}
          onClick={() => {
            setExportMenuOpen((v) => !v)
            setZoomMenuOpen(false)
          }}
          aria-label="Export canvas options"
          title="Export PNG, SVG, or JSON"
        >
          {exporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
        </EditorButton>

        {exportMenuOpen && (
          <div className="absolute bottom-full left-0 sm:left-auto sm:right-0 mb-2 w-48 p-1 bg-bg-surface/95 backdrop-blur-2xl rounded-xl shadow-2xl z-50">
            <button
              type="button"
              onClick={() => runExport('png')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-text-muted" />
              <span>Export PNG ({settings.exportScale}x)</span>
            </button>
            <button
              type="button"
              onClick={() => runExport('svg')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <FileCode2 className="h-3.5 w-3.5 text-text-muted" />
              <span>Export SVG</span>
            </button>
            <button
              type="button"
              onClick={() => runExport('copy')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <Copy className="h-3.5 w-3.5 text-text-muted" />
              <span>Copy PNG to Clipboard</span>
            </button>
            <div className="h-px bg-white/[0.08] my-1 mx-1.5" />
            <button
              type="button"
              onClick={() => runExport('mermaid')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <Workflow className="h-3.5 w-3.5 text-text-muted" />
              <span>Export Mermaid (.mmd)</span>
            </button>
            <button
              type="button"
              onClick={() => runExport('mermaid-copy')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <Copy className="h-3.5 w-3.5 text-text-muted" />
              <span>Copy Mermaid Syntax</span>
            </button>
            <button
              type="button"
              onClick={() => runExport('json')}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06]"
            >
              <Braces className="h-3.5 w-3.5 text-text-muted" />
              <span>Export JSON Snapshot</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
