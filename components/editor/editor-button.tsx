'use client'

import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cn } from '@/lib/utils'
import { editorButtonVariants } from './editor-button-styles'
import type { EditorButtonSize, EditorButtonTone } from './editor-button-styles'

export type { EditorButtonSize, EditorButtonTone }

export type EditorButtonProps = ButtonPrimitive.Props & {
  tone?: EditorButtonTone
  size?: EditorButtonSize
}

export function EditorButton({ tone, size, className, ...props }: EditorButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(editorButtonVariants({ tone, size }), className)}
      {...props}
    />
  )
}
