// Server-safe style module: no 'use client' here so server components (e.g.
// app/not-found.tsx) can call editorButtonClass() during prerender. The
// interactive EditorButton component lives in editor-button.tsx.
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

export const editorButtonVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-xl border-0 text-sm font-medium whitespace-nowrap select-none transition-[transform,filter,box-shadow,background-color,color] duration-200 active:not-disabled:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary-text disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      tone: {
        // Flat theme-token surfaces with no decorative gradients or colored halos.
        primary:
          'bg-accent-primary font-semibold text-primary-foreground shadow-sm hover:brightness-110',
        primarySoft:
          'bg-accent-primary-dim text-accent-primary-text shadow-none hover:bg-accent-primary/35',
        surface:
          'bg-bg-elevated text-text-primary shadow-none hover:bg-bg-subtle',
        socket:
          'bg-bg-elevated text-text-secondary shadow-none hover:bg-bg-subtle hover:text-text-primary',
        ai: 'bg-accent-primary font-semibold text-primary-foreground shadow-sm hover:brightness-110',
        aiSoft:
          'bg-accent-primary-dim text-accent-primary-text shadow-none hover:bg-accent-primary/35',
        destructive:
          'bg-state-error font-semibold text-white shadow-sm hover:brightness-105',
        ghost3d:
          'bg-transparent text-text-secondary shadow-none hover:bg-bg-elevated hover:text-text-primary',
      },
      size: {
        xs: 'h-7 gap-1.5 px-2.5 text-xs',
        sm: 'h-8 gap-1.5 px-3 text-xs',
        md: 'h-9 gap-2 px-3.5 text-sm',
        lg: 'h-11 gap-2 px-5 text-sm',
        icon: 'h-8 w-8 p-0',
        'icon-sm': 'h-7 w-7 p-0',
        'icon-md': 'h-9 w-9 p-0',
        'icon-lg': 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      tone: 'surface',
      size: 'md',
    },
  }
)

export type EditorButtonTone = NonNullable<VariantProps<typeof editorButtonVariants>['tone']>
export type EditorButtonSize = NonNullable<VariantProps<typeof editorButtonVariants>['size']>

export function editorButtonClass({
  tone,
  size,
  className,
}: {
  tone?: EditorButtonTone
  size?: EditorButtonSize
  className?: string
} = {}) {
  return cn(editorButtonVariants({ tone, size }), className)
}
