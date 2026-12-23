'use client'

import React, { useId, useState } from 'react'
import { useOrganization } from '@clerk/nextjs'
import { useMutation, useQuery } from 'convex/react'
import { Check, Copy, Loader2, Trash2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { EditorButton } from '@/components/ui/editor-button'
import { cn } from '@/lib/utils'
import { ghostAuthInputClass } from './clerk-shared'

function formatInviteExpiry(expiresAt: number, now: number): string {
  const remainingMs = expiresAt - now
  if (remainingMs <= 0) return 'Expired'
  const days = Math.ceil(remainingMs / (1000 * 60 * 60 * 24))
  return days === 1 ? 'Expires in 1d' : `Expires in ${days}d`
}

export function OrgInvitePage() {
  const { organization, membership } = useOrganization()
  const isAdmin = membership?.role === 'org:admin'

  const pendingInvites = useQuery(
    api.orgInvites.listForOrg,
    organization?.id && isAdmin ? { orgId: organization.id } : 'skip'
  )
  const revokeInvite = useMutation(api.orgInvites.revokeInvite)

  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'org:member' | 'org:admin'>('org:member')
  const [submitting, setSubmitting] = useState(false)
  const [latestLink, setLatestLink] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const emailId = useId()

  if (!organization) return null

  const copyInviteUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedKey(key)
      toast.success('Invite link copied')
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000)
    } catch {
      toast.error('Could not copy link')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || !isAdmin) return

    setSubmitting(true)
    try {
      const res = await fetch('/api/organizations/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          orgId: organization.id,
          role,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        inviteUrl?: string
        recipientFound?: boolean
        emailSent?: boolean
      }
      if (!res.ok) {
        toast.error(data.error || 'Could not send invitation')
        return
      }

      setEmail('')
      if (data.inviteUrl) {
        setLatestLink(data.inviteUrl)
      }
      toast.success(
        data.emailSent
          ? `Invitation email sent to ${trimmed}`
          : data.recipientFound
            ? 'In-app notification sent — share the link below too'
            : 'Invite created — share the link below'
      )
    } catch {
      toast.error('Could not create invitation')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevoke = async (inviteId: Id<'orgInvites'>) => {
    setRevokingId(inviteId)
    try {
      await revokeInvite({ inviteId })
      toast.success('Invitation revoked')
    } catch {
      toast.error('Could not revoke invitation')
    } finally {
      setRevokingId(null)
    }
  }

  if (!isAdmin) {
    return (
      <div className="space-y-2 py-2">
        <h2 className="font-heading text-base font-semibold text-text-primary">Invite members</h2>
        <p className="text-xs text-text-muted">
          Only organization admins can invite new members to {organization.name}.
        </p>
      </div>
    )
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  return (
    <div className="space-y-6 text-text-primary">
      <div>
        <h2 className="font-heading text-lg font-semibold tracking-tight text-text-primary">
          Invite members
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Existing Ghost AI users receive an instant notification. Anyone can also join via the
          invite link.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor={emailId}
            className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
          >
            Email address
          </label>
          <input
            id={emailId}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@company.com"
            className={cn(ghostAuthInputClass, 'border-0 bg-white/[0.04]')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-xl bg-white/[0.04] p-1">
            {(
              [
                { value: 'org:member', label: 'Member' },
                { value: 'org:admin', label: 'Admin' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRole(option.value)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  role === option.value
                    ? 'bg-accent-primary-dim text-accent-primary-text'
                    : 'text-text-muted hover:text-text-primary'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <EditorButton type="submit" tone="primary" size="sm" disabled={submitting || !email.trim()}>
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            <span>Send invite</span>
          </EditorButton>
        </div>
      </form>

      {latestLink && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-accent-primary-text">Shareable invite link</div>
            <div className="truncate font-mono text-xs text-text-secondary">{latestLink}</div>
          </div>
          <button
            type="button"
            onClick={() => void copyInviteUrl(latestLink, 'latest')}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-text-primary cursor-pointer shrink-0"
          >
            {copiedKey === 'latest' ? (
              <>
                <Check className="h-3.5 w-3.5 text-state-success" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy link</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className="space-y-2 pt-2">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          Pending invitations ({pendingInvites?.length ?? 0})
        </div>

        {pendingInvites === undefined ? (
          <div className="space-y-2">
            <div className="h-11 rounded-xl bg-white/[0.03] animate-pulse" />
            <div className="h-11 rounded-xl bg-white/[0.03] animate-pulse" />
          </div>
        ) : pendingInvites.length === 0 ? (
          <p className="py-3 text-xs text-text-faint">No pending invitations.</p>
        ) : (
          <div className="space-y-1">
            {pendingInvites.map((inv) => {
              const inviteUrl = origin ? `${origin}/invite/${inv.token}` : `/invite/${inv.token}`
              return (
                <div
                  key={inv._id}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.04]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-text-primary">
                      {inv.email}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-text-muted">
                      <span>{inv.role === 'org:admin' ? 'Admin' : 'Member'}</span>
                      <span>·</span>
                      <span>{formatInviteExpiry(inv.expiresAt, now)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Copy invite link"
                      aria-label={`Copy invite link for ${inv.email}`}
                      onClick={() => void copyInviteUrl(inviteUrl, inv._id)}
                      className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
                    >
                      {copiedKey === inv._id ? (
                        <Check className="h-3.5 w-3.5 text-state-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Revoke invitation"
                      aria-label={`Revoke invitation for ${inv.email}`}
                      disabled={revokingId === inv._id}
                      onClick={() => void handleRevoke(inv._id)}
                      className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-state-error/10 hover:text-state-error disabled:opacity-50 cursor-pointer"
                    >
                      {revokingId === inv._id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
