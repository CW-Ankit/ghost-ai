'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useOrganizationList } from '@clerk/nextjs'
import { Building2, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/ui/editor-button'
import {
  extractClerkError,
  ghostAuthInputClass,
  slugifyWorkspaceName,
} from './ghost-clerk-shared'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

interface GhostCreateOrgDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (orgId: string) => void
}

export function GhostCreateOrgDialog({ open, onOpenChange, onCreated }: GhostCreateOrgDialogProps) {
  const router = useRouter()
  const { createOrganization, setActive, isLoaded } = useOrganizationList()

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const nameId = useId()
  const slugId = useId()
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      setName('')
      setSlug('')
      setSlugTouched(false)
      nameInputRef.current?.focus()
    }, 40)
    return () => clearTimeout(timer)
  }, [open])

  const handleNameChange = (val: string) => {
    setName(val)
    if (!slugTouched) {
      setSlug(slugifyWorkspaceName(val))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isLoaded || !createOrganization || !setActive || !name.trim()) return

    setSubmitting(true)
    try {
      const org = await createOrganization({
        name: name.trim(),
        slug: slug.trim() || undefined,
      })
      await setActive({ organization: org.id })
      toast.success(`Workspace "${org.name}" created`)
      onOpenChange(false)
      onCreated?.(org.id)
      router.push('/editor')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not create organization'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="sm:max-w-[440px] rounded-3xl border-0 bg-[#0e141c] p-6 shadow-[0_28px_80px_-16px_rgba(0,0,0,0.9)]"
      >
        <DialogHeader className="flex-row items-center gap-3 pr-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(180deg,#15303d_0%,#0c1f28_100%)] text-[#8ee0ea]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <DialogTitle className="font-heading text-base font-semibold text-text-primary">
              Create Team Workspace
            </DialogTitle>
            <DialogDescription className="text-xs text-text-muted">
              Create a shared workspace for your team.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label
              htmlFor={nameId}
              className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
            >
              Workspace Name
            </label>
            <input
              ref={nameInputRef}
              id={nameId}
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Core Platform Team"
              className={ghostAuthInputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={slugId}
              className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
            >
              Slug
            </label>
            <input
              id={slugId}
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(slugifyWorkspaceName(e.target.value))
              }}
              placeholder="core-platform-team"
              className={cn(ghostAuthInputClass, 'font-mono text-xs')}
            />
          </div>

          <DialogFooter className="mx-0 mb-0 mt-2 border-0 bg-transparent p-0 pt-2">
            <EditorButton type="button" tone="socket" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </EditorButton>
            <EditorButton
              type="submit"
              tone="primary"
              size="sm"
              disabled={submitting || !name.trim()}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Create Workspace</span>
            </EditorButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
