'use client'

import * as React from 'react'
import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import { cn } from '@/lib/utils'

interface GhostScrollAreaProps extends ScrollAreaPrimitive.Root.Props {
  orientation?: 'vertical' | 'horizontal' | 'both'
  viewportClassName?: string
  hideScrollbar?: boolean
  edgeFade?: boolean
}

export function GhostScrollArea({
  className,
  viewportClassName,
  orientation = 'vertical',
  hideScrollbar = false,
  edgeFade = false,
  children,
  ...props
}: GhostScrollAreaProps) {
  const showVertical = !hideScrollbar && (orientation === 'vertical' || orientation === 'both')
  const showHorizontal = !hideScrollbar && (orientation === 'horizontal' || orientation === 'both')

  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const [fadeState, setFadeState] = React.useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  })

  const updateEdgeFade = React.useCallback(() => {
    if (!edgeFade || orientation !== 'horizontal') return
    const el = viewportRef.current
    if (!el) return
    const hasOverflow = el.scrollWidth - el.clientWidth > 2
    const nextLeft = hasOverflow && el.scrollLeft > 4
    const nextRight = hasOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setFadeState((prev) =>
      prev.left === nextLeft && prev.right === nextRight
        ? prev
        : { left: nextLeft, right: nextRight }
    )
  }, [edgeFade, orientation])

  React.useEffect(() => {
    if (!edgeFade || orientation !== 'horizontal') return
    const el = viewportRef.current
    if (!el) return

    updateEdgeFade()
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => updateEdgeFade()) : null
    observer?.observe(el)
    if (el.firstElementChild) {
      observer?.observe(el.firstElementChild)
    }
    return () => observer?.disconnect()
  }, [edgeFade, orientation, updateEdgeFade, children])

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (orientation !== 'horizontal' || !hideScrollbar) return
    const el = viewportRef.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX) && event.deltaY !== 0) {
      el.scrollLeft += event.deltaY
      updateEdgeFade()
    }
  }

  const maskImage = React.useMemo(() => {
    if (!edgeFade || orientation !== 'horizontal') return undefined
    if (!fadeState.left && !fadeState.right) return undefined
    const leftStop = fadeState.left ? 'transparent 0%, black 28px' : 'black 0%'
    const rightStop = fadeState.right
      ? 'black calc(100% - 36px), transparent 100%'
      : 'black 100%'
    return `linear-gradient(to right, ${leftStop}, ${rightStop})`
  }, [edgeFade, orientation, fadeState.left, fadeState.right])

  return (
    <ScrollAreaPrimitive.Root
      data-slot="ghost-scroll-area"
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        data-slot="ghost-scroll-area-viewport"
        onScroll={edgeFade ? updateEdgeFade : undefined}
        onWheel={handleWheel}
        style={maskImage ? { maskImage, WebkitMaskImage: maskImage } : undefined}
        className={cn(
          'size-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-accent-primary-text/45',
          hideScrollbar && 'no-scrollbar',
          viewportClassName
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>

      {showVertical && (
        <ScrollAreaPrimitive.Scrollbar
          orientation="vertical"
          className="flex w-2.5 touch-none select-none p-[2px] transition-opacity duration-200 data-[hovering]:opacity-100 data-[scrolling]:opacity-100"
        >
          <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-lg bg-white/[0.14] hover:bg-accent-primary-text/45 active:bg-accent-primary-text/60 transition-colors duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]" />
        </ScrollAreaPrimitive.Scrollbar>
      )}

      {showHorizontal && (
        <ScrollAreaPrimitive.Scrollbar
          orientation="horizontal"
          className="flex h-2 touch-none select-none flex-col p-[2px] transition-opacity duration-200 data-[hovering]:opacity-100 data-[scrolling]:opacity-100"
        >
          <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-lg bg-white/[0.14] hover:bg-accent-primary-text/45 active:bg-accent-primary-text/60 transition-colors duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]" />
        </ScrollAreaPrimitive.Scrollbar>
      )}

      <ScrollAreaPrimitive.Corner className="bg-transparent" />
    </ScrollAreaPrimitive.Root>
  )
}
