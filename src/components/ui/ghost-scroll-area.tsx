'use client'

import * as React from 'react'
import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import { cn } from '@/lib/utils'

interface GhostScrollAreaProps extends ScrollAreaPrimitive.Root.Props {
  orientation?: 'vertical' | 'horizontal' | 'both'
  viewportClassName?: string
}

export function GhostScrollArea({
  className,
  viewportClassName,
  orientation = 'vertical',
  children,
  ...props
}: GhostScrollAreaProps) {
  const showVertical = orientation === 'vertical' || orientation === 'both'
  const showHorizontal = orientation === 'horizontal' || orientation === 'both'

  return (
    <ScrollAreaPrimitive.Root
      data-slot="ghost-scroll-area"
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        data-slot="ghost-scroll-area-viewport"
        className={cn(
          'size-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-accent-primary/40',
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
          <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-lg bg-white/[0.14] hover:bg-[#7ecbd4]/45 active:bg-[#7ecbd4]/60 transition-colors duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]" />
        </ScrollAreaPrimitive.Scrollbar>
      )}

      {showHorizontal && (
        <ScrollAreaPrimitive.Scrollbar
          orientation="horizontal"
          className="flex h-2 touch-none select-none flex-col p-[2px] transition-opacity duration-200 data-[hovering]:opacity-100 data-[scrolling]:opacity-100"
        >
          <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-lg bg-white/[0.14] hover:bg-[#7ecbd4]/45 active:bg-[#7ecbd4]/60 transition-colors duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]" />
        </ScrollAreaPrimitive.Scrollbar>
      )}

      <ScrollAreaPrimitive.Corner className="bg-transparent" />
    </ScrollAreaPrimitive.Root>
  )
}
