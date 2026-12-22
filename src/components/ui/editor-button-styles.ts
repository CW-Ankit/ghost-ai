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
        // Gradients derive their stops from theme tokens via color-mix() so
        // no raw hex values are needed. Primary and AI actions share the
        // monochromatic #01497c / #5ba8dc brand ramp.
        primary:
          'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent-primary)_88%,white)_0%,var(--accent-primary)_100%)] font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(229,229,229,0.22),0_8px_20px_-6px_color-mix(in_srgb,var(--accent-primary)_50%,transparent)] hover:brightness-110',
        primarySoft:
          'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-primary)_34%,transparent)_0%,color-mix(in_srgb,var(--accent-primary)_22%,transparent)_100%)] text-accent-primary-text shadow-[inset_0_1px_0_rgba(229,229,229,0.12),0_6px_14px_-6px_rgba(0,0,0,0.7)] hover:brightness-115',
        surface:
          'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-subtle)_88%,white)_0%,var(--bg-elevated)_100%)] text-text-primary shadow-[inset_0_1px_0_rgba(229,229,229,0.12),0_8px_18px_-6px_rgba(0,0,0,0.85)] hover:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-subtle)_83%,white)_0%,var(--bg-subtle)_100%)]',
        socket:
          'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-subtle)_87%,white)_0%,var(--bg-elevated)_100%)] text-text-secondary shadow-[inset_0_1px_0_rgba(229,229,229,0.12),0_6px_14px_-4px_rgba(0,0,0,0.85)] hover:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-subtle)_84%,white)_0%,var(--bg-subtle)_100%)] hover:text-text-primary',
        ai: 'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent-primary)_88%,white)_0%,var(--accent-primary)_100%)] font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(229,229,229,0.22),0_8px_20px_-6px_color-mix(in_srgb,var(--accent-primary)_50%,transparent)] hover:brightness-110',
        aiSoft:
          'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-primary)_34%,transparent)_0%,color-mix(in_srgb,var(--accent-primary)_22%,transparent)_100%)] text-accent-primary-text shadow-[inset_0_1px_0_color-mix(in_srgb,var(--accent-primary-text)_30%,transparent),0_6px_16px_-6px_color-mix(in_srgb,var(--accent-primary)_40%,transparent)] hover:brightness-115',
        destructive:
          'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--state-error)_88%,white)_0%,color-mix(in_oklab,var(--state-error)_88%,black)_100%)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_8px_20px_-6px_color-mix(in_srgb,var(--state-error)_40%,transparent)] hover:brightness-105',
        ghost3d:
          'bg-transparent text-text-secondary shadow-none hover:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-subtle)_88%,white)_0%,var(--bg-elevated)_100%)] hover:text-text-primary hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_-4px_rgba(0,0,0,0.75)]',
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
