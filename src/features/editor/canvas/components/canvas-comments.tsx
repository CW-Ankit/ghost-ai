'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  useCreateThread,
  useEditThreadMetadata,
  useThreads,
} from '@liveblocks/react'
import { Composer, Thread } from '@liveblocks/react-ui'
import '@liveblocks/react-ui/styles.css'
import '@liveblocks/react-ui/styles/dark/attributes.css'
import { useReactFlow, useViewport } from '@xyflow/react'
import { CheckCircle2, MessageSquare, MessageSquarePlus, RotateCcw, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CanvasCommentsOverlayProps {
  showComments: boolean
  isPlacing: boolean
  onStopPlacing: () => void
  isReadOnly: boolean
  showResolved: boolean
}

export function useUnresolvedCommentCount(): number {
  const { threads } = useThreads()
  return useMemo(() => {
    if (!threads) return 0
    return threads.filter((t) => !t.metadata?.resolved).length
  }, [threads])
}

export function CanvasCommentsOverlay({
  showComments,
  isPlacing,
  onStopPlacing,
  isReadOnly,
  showResolved,
}: CanvasCommentsOverlayProps) {
  const { threads } = useThreads()
  const createThread = useCreateThread()
  const editThreadMetadata = useEditThreadMetadata()
  const { screenToFlowPosition } = useReactFlow()
  const { x: viewportX, y: viewportY, zoom } = useViewport()

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [composerPos, setComposerPos] = useState<{ x: number; y: number } | null>(null)

  const visibleThreads = useMemo(() => {
    if (!threads || !showComments) return []
    return threads.filter((t) => {
      const hasCoords = typeof t.metadata?.x === 'number' && typeof t.metadata?.y === 'number'
      if (!hasCoords) return false
      if (!showResolved && t.metadata?.resolved) return false
      return true
    })
  }, [threads, showComments, showResolved])

  const activeThread = useMemo(
    () => visibleThreads.find((t) => t.id === activeThreadId) ?? null,
    [visibleThreads, activeThreadId]
  )

  useEffect(() => {
    if (!isPlacing && !activeThreadId && !composerPos) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (composerPos) setComposerPos(null)
        else if (activeThreadId) setActiveThreadId(null)
        else if (isPlacing) onStopPlacing()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPlacing, activeThreadId, composerPos, onStopPlacing])

  const handlePlaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isReadOnly || !isPlacing) return
    e.stopPropagation()
    const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    setActiveThreadId(null)
    setComposerPos({ x: Math.round(flowPos.x), y: Math.round(flowPos.y) })
    onStopPlacing()
  }

  return (
    <>
      {/* Click-capture layer when dropping a new comment pin */}
      {isPlacing && !isReadOnly && (
        <div
          onClick={handlePlaceClick}
          className="absolute inset-0 z-30 cursor-crosshair bg-accent-primary/5"
          aria-label="Click on the canvas to place a comment"
        >
          <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 rounded-xl bg-bg-surface/95 px-3 py-1.5 text-xs text-text-primary shadow-xl backdrop-blur-xl flex items-center gap-2">
            <MessageSquarePlus className="h-3.5 w-3.5 text-accent-primary-text" />
            <span>Click anywhere to drop a comment · Esc to cancel</span>
          </div>
        </div>
      )}

      {/* Existing comment pins projected onto canvas coordinates */}
      {showComments && (
        <div className="pointer-events-none absolute inset-0 z-25 overflow-hidden">
          {visibleThreads.map((thread, index) => {
            const left = thread.metadata.x * zoom + viewportX
            const top = thread.metadata.y * zoom + viewportY
            const isSelected = activeThreadId === thread.id
            const isResolved = Boolean(thread.metadata.resolved)

            return (
              <button
                key={thread.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setComposerPos(null)
                  setActiveThreadId((prev) => (prev === thread.id ? null : thread.id))
                }}
                aria-label={`Open comment thread ${index + 1}${isResolved ? ' (resolved)' : ''}`}
                style={{ left, top }}
                className={cn(
                  'pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex h-7 min-w-7 items-center justify-center rounded-xl px-1.5 text-[11px] font-semibold shadow-xl transition-transform hover:scale-105 cursor-pointer',
                  isSelected
                    ? 'bg-accent-primary text-primary-foreground ring-2 ring-accent-primary-text/60'
                    : isResolved
                      ? 'bg-bg-elevated/90 text-text-faint ring-1 ring-border-default'
                      : 'bg-bg-surface/95 text-text-primary ring-1 ring-white/20'
                )}
              >
                <MessageSquare className="h-3 w-3 mr-1 shrink-0" />
                <span>{index + 1}</span>
              </button>
            )
          })}

          {/* New thread Composer anchored to flow coordinates */}
          {composerPos && !isReadOnly && (
            <div
              data-theme="dark"
              data-canvas-chrome="true"
              style={{
                left: Math.max(16, Math.min(composerPos.x * zoom + viewportX, typeof window !== 'undefined' ? window.innerWidth - 360 : 800)),
                top: Math.max(16, Math.min(composerPos.y * zoom + viewportY, typeof window !== 'undefined' ? window.innerHeight - 200 : 500)),
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto lb-root ghost-lb-popover absolute w-[320px] rounded-2xl bg-bg-surface/98 p-2 shadow-2xl backdrop-blur-2xl ring-1 ring-white/10"
            >
              <div className="mb-1.5 flex items-center justify-between px-1.5">
                <span className="text-[11px] font-medium text-text-muted">New comment</span>
                <button
                  type="button"
                  onClick={() => setComposerPos(null)}
                  aria-label="Cancel comment"
                  className="rounded-lg p-1 text-text-muted hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <Composer
                autoFocus
                onComposerSubmit={({ body }) => {
                  const created = createThread({
                    body,
                    metadata: {
                      x: composerPos.x,
                      y: composerPos.y,
                      resolved: false,
                    },
                  })
                  setComposerPos(null)
                  setActiveThreadId(created.id)
                }}
              />
            </div>
          )}

          {/* Open Thread popover */}
          {activeThread && (
            <div
              data-theme="dark"
              data-canvas-chrome="true"
              style={{
                left: Math.max(16, Math.min(activeThread.metadata.x * zoom + viewportX + 16, typeof window !== 'undefined' ? window.innerWidth - 360 : 800)),
                top: Math.max(16, Math.min(activeThread.metadata.y * zoom + viewportY - 16, typeof window !== 'undefined' ? window.innerHeight - 320 : 400)),
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto lb-root ghost-lb-popover absolute w-[336px] max-h-[380px] overflow-y-auto rounded-2xl bg-bg-surface/98 shadow-2xl backdrop-blur-2xl ring-1 ring-white/10"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-default bg-bg-surface/95 px-3 py-2">
                <span className="text-[11px] font-medium text-text-secondary">
                  {activeThread.metadata.resolved ? 'Resolved thread' : 'Comment thread'}
                </span>
                <div className="flex items-center gap-1">
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextResolved = !activeThread.metadata.resolved
                        editThreadMetadata({
                          threadId: activeThread.id,
                          metadata: { resolved: nextResolved },
                        })
                        if (nextResolved && !showResolved) {
                          setActiveThreadId(null)
                        }
                      }}
                      title={activeThread.metadata.resolved ? 'Reopen thread' : 'Resolve thread'}
                      aria-label={activeThread.metadata.resolved ? 'Reopen thread' : 'Resolve thread'}
                      className="rounded-lg p-1 text-text-muted hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                    >
                      {activeThread.metadata.resolved ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(null)}
                    aria-label="Close thread"
                    className="rounded-lg p-1 text-text-muted hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <Thread thread={activeThread} showComposer={!isReadOnly} />
            </div>
          )}
        </div>
      )}
    </>
  )
}
