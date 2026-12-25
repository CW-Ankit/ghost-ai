'use client'

import React, { useEffect, useState } from 'react'
import { useMutation } from 'convex/react'
import { useUser } from '@clerk/nextjs'
import { Bug, Check, Lightbulb, Loader2, MessageSquare } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/ui/editor-button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type FeedbackCategory = 'bug' | 'feature' | 'general'

interface FeedbackDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultCategory?: FeedbackCategory
}

const CATEGORY_OPTIONS: { value: FeedbackCategory; label: string; icon: typeof Bug }[] = [
  { value: 'bug', label: 'Bug', icon: Bug },
  { value: 'feature', label: 'Idea', icon: Lightbulb },
  { value: 'general', label: 'General', icon: MessageSquare },
]

export function FeedbackDialog({
  open,
  onOpenChange,
  defaultCategory = 'bug',
}: FeedbackDialogProps) {
  const { user } = useUser()
  const submitFeedback = useMutation(api.beta.submitFeedback)

  const [category, setCategory] = useState<FeedbackCategory>(defaultCategory)
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    setCategory(defaultCategory)
    setSubmitted(false)
    const userEmail = user?.primaryEmailAddress?.emailAddress
    if (userEmail) {
      setEmail((prev) => prev || userEmail)
    }
  }, [open, defaultCategory, user])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmed = message.trim()
    if (trimmed.length < 5) {
      toast.error('Please share at least 5 characters.')
      return
    }

    setIsSubmitting(true)
    try {
      await submitFeedback({
        category,
        message: trimmed,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(typeof window !== 'undefined'
          ? {
              pagePath: window.location.pathname,
              userAgent: navigator.userAgent.slice(0, 300),
            }
          : {}),
      })
      setSubmitted(true)
      setMessage('')
      toast.success('Feedback sent. Thanks for helping improve Ghost AI.')
    } catch (error: unknown) {
      const msg =
        error instanceof Error && error.message
          ? error.message
          : 'Could not send feedback. Try again.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton className="sm:max-w-[440px]">
        <DialogHeader className="pr-8">
          <div className="flex items-center gap-2 text-text-primary">
            <MessageSquare className="h-5 w-5 text-text-secondary shrink-0" />
            <DialogTitle className="text-lg font-semibold">Send beta feedback</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-text-muted leading-relaxed">
            Report a bug, request a feature, or tell us what felt rough.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="space-y-4 pt-1">
            <div className="rounded-2xl bg-state-success/10 p-4 flex items-start gap-3">
              <Check className="h-4 w-4 text-state-success shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-medium text-text-primary">Received</p>
                <p className="text-text-muted leading-relaxed">
                  Thanks for taking a moment to write in during the beta.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <EditorButton
                tone="surface"
                size="md"
                onClick={() => onOpenChange(false)}
                className="text-xs px-4"
              >
                Close
              </EditorButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORY_OPTIONS.map((option) => {
                const Icon = option.icon
                const selected = category === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setCategory(option.value)}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                      selected
                        ? 'bg-accent-primary-dim text-text-primary'
                        : 'bg-white/[0.03] text-text-muted hover:bg-white/[0.06] hover:text-text-secondary'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{option.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feedback-message" className="text-xs font-medium text-text-secondary block">
                Details
              </label>
              <textarea
                id="feedback-message"
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                placeholder={
                  category === 'bug'
                    ? 'What happened, and what did you expect to happen?'
                    : category === 'feature'
                      ? 'What would make Ghost AI more useful for your team?'
                      : 'Share any thoughts on the beta experience.'
                }
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full resize-none rounded-xl border border-white/[0.09] bg-bg-base/85 px-3 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-faint outline-none focus:border-accent-primary-text"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feedback-email" className="text-xs font-medium text-text-secondary block">
                Reply email <span className="text-text-faint font-normal">(optional)</span>
              </label>
              <Input
                id="feedback-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-bg-base/85 border-white/[0.09] text-text-primary placeholder:text-text-faint rounded-xl text-xs h-9"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <EditorButton
                type="button"
                tone="ghost3d"
                size="md"
                onClick={() => onOpenChange(false)}
                className="text-xs px-3"
              >
                Cancel
              </EditorButton>
              <EditorButton
                type="submit"
                tone="primary"
                size="md"
                disabled={isSubmitting || message.trim().length < 5}
                className="text-xs px-4"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Send feedback</span>
              </EditorButton>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
