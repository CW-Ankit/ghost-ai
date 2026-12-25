'use client'

import React, { useEffect, useState } from 'react'
import { useMutation } from 'convex/react'
import { useUser } from '@clerk/nextjs'
import { Check, Loader2, Sparkles } from 'lucide-react'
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

export type WaitlistPlanInterest = 'pro' | 'team' | 'general'

interface WaitlistDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultPlan?: WaitlistPlanInterest
  source: string
  heading?: string
  description?: string
}

const PLAN_OPTIONS: { value: WaitlistPlanInterest; label: string; hint: string }[] = [
  { value: 'pro', label: 'Pro', hint: 'Higher daily AI limits & all models' },
  { value: 'team', label: 'Team', hint: 'Shared org workspaces & 90-day Trash' },
  { value: 'general', label: 'Early access', hint: 'General launch updates' },
]

export function WaitlistDialog({
  open,
  onOpenChange,
  defaultPlan = 'pro',
  source,
  heading,
  description,
}: WaitlistDialogProps) {
  const { user } = useUser()
  const joinWaitlist = useMutation(api.beta.joinWaitlist)

  const [email, setEmail] = useState('')
  const [planInterest, setPlanInterest] = useState<WaitlistPlanInterest>(defaultPlan)
  const [note, setNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedState, setSubmittedState] = useState<'idle' | 'new' | 'updated'>('idle')

  useEffect(() => {
    if (!open) return
    setPlanInterest(defaultPlan)
    setSubmittedState('idle')
    const userEmail = user?.primaryEmailAddress?.emailAddress
    if (userEmail) {
      setEmail((prev) => prev || userEmail)
    }
  }, [open, defaultPlan, user])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      toast.error('Enter your email address.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await joinWaitlist({
        email: trimmedEmail,
        planInterest,
        source,
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      setSubmittedState(result.alreadyJoined ? 'updated' : 'new')
      toast.success(
        result.alreadyJoined
          ? 'Your waitlist preferences were updated.'
          : 'You are on the early access waitlist.'
      )
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Could not join the waitlist. Try again.'
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton className="sm:max-w-[440px]">
        <DialogHeader className="pr-8">
          <div className="flex items-center gap-2 text-text-primary">
            <Sparkles className="h-5 w-5 text-accent-primary-text shrink-0" />
            <DialogTitle className="text-lg font-semibold">
              {heading ?? 'Join the Pro & Team waitlist'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-text-muted leading-relaxed">
            {description ??
              'Ghost AI is in free public beta. Paid plans with persistent AI chat history, version history, and higher limits are next.'}
          </DialogDescription>
        </DialogHeader>

        {submittedState !== 'idle' ? (
          <div className="space-y-4 pt-1">
            <div className="rounded-2xl bg-state-success/10 p-4 flex items-start gap-3">
              <Check className="h-4 w-4 text-state-success shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-medium text-text-primary">
                  {submittedState === 'updated' ? 'Waitlist updated' : "You're on the list"}
                </p>
                <p className="text-text-muted leading-relaxed">
                  We saved <span className="text-text-secondary font-medium">{email.trim()}</span>{' '}
                  for <span className="text-text-secondary font-medium">{planInterest}</span>{' '}
                  updates. We will email you before paid plans open.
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
            <div className="space-y-1.5">
              <label htmlFor="waitlist-email" className="text-xs font-medium text-text-secondary block">
                Work or personal email
              </label>
              <Input
                id="waitlist-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-bg-base/85 border-white/[0.09] text-text-primary placeholder:text-text-faint rounded-xl text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary block">Interested in</span>
              <div className="grid grid-cols-1 gap-1.5">
                {PLAN_OPTIONS.map((option) => {
                  const selected = planInterest === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPlanInterest(option.value)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer',
                        selected
                          ? 'bg-accent-primary-dim text-text-primary'
                          : 'bg-white/[0.03] text-text-secondary hover:bg-white/[0.06]'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-text-primary">{option.label}</div>
                        <div className="text-[11px] text-text-muted truncate">{option.hint}</div>
                      </div>
                      {selected && <Check className="h-3.5 w-3.5 text-accent-primary-text shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="waitlist-note" className="text-xs font-medium text-text-secondary block">
                What are you designing? <span className="text-text-faint font-normal">(optional)</span>
              </label>
              <Input
                id="waitlist-note"
                type="text"
                maxLength={500}
                placeholder="Team size, workflow, or feature request"
                value={note}
                onChange={(e) => setNote(e.target.value)}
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
                disabled={isSubmitting}
                className="text-xs px-4"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Join waitlist</span>
              </EditorButton>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
