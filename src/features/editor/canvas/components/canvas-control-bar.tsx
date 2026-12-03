'use client'

import React from 'react'
import { ZoomIn, ZoomOut, Maximize2, Undo2, Redo2 } from 'lucide-react'
import { useReactFlow, useViewport } from '@xyflow/react'
import { EditorButton } from '@/components/ui/editor-button'

interface CanvasControlBarProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onFitView: () => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  isReadOnly?: boolean
}

export function CanvasControlBar({
  onZoomIn,
  onZoomOut,
  onFitView,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  isReadOnly = false,
}: CanvasControlBarProps) {
  const { zoom } = useViewport()
  const { zoomTo } = useReactFlow()
  const zoomPercent = Math.round(zoom * 100)

  return (
    <div data-canvas-chrome="true" className="absolute bottom-4 left-4 z-40 flex items-center gap-2">
      {/* Excalidraw-style Zoom Capsule */}
      <div className="flex items-center gap-0.5 p-1 bg-[#0d1117]/92 backdrop-blur-xl border border-white/[0.09] rounded-xl shadow-xl">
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
          onClick={() => zoomTo(1, { duration: 250 })}
          title="Reset Zoom to 100%"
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
          title="Fit all elements"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </EditorButton>
      </div>

      {/* Undo / Redo Capsule */}
      {!isReadOnly && (
        <div className="flex items-center gap-0.5 p-1 bg-[#0d1117]/92 backdrop-blur-xl border border-white/[0.09] rounded-xl shadow-xl">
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
    </div>
  )
}
