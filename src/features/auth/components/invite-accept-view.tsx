'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth, useOrganizationList } from '@clerk/nextjs'
import { useQuery } from 'convex/react'
import { AlertCircle, Building2, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import { EditorButton } from '@/components/ui/editor-button'

export function InviteAcceptView({ token }: { token: string }) {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const { setActive, userMemberships } = useOrganizationList({
    userMemberships: { infinite: true },
  })
  const invite = useQuery(api.orgInvites.getByToken, token ? { token } : 'skip')

  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const isExpired = invite ? invite.expiresAt <= now : false
  const redirectParam = encodeURIComponent(`/invite/${token}`)

  const handleAccept = async () => {
    setAccepting(true)
    setError(null)
    try {
      const res = await fetch('/api/organizations/invites/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        orgId?: string
        orgName?: string
      }
      if (!res.ok) {
        setError(data.error || 'Could not accept invitation')
        return
      }

      await userMemberships.revalidate?.()
      if (setActive && data.orgId) {
        await setActive({ organization: data.orgId })
      }
      toast.success(`Joined ${data.orgName || 'workspace'}`)
      router.push('/editor')
    } catch {
      setError('Could not accept invitation')
    } finally {
      setAccepting(false)
    }
  }

  return (
    <div className="w-full rounded-2xl bg-bg-surface/95 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_28px_80px_-16px_rgba(0,0,0,0.88)] space-y-5">
      {invite === undefined || !isLoaded ? (
        <div className="py-8 flex flex-col items-center gap-3 text-text-muted">
          <Loader2 className="h-6 w-6 animate-spin text-accent-primary-text" />
          <p className="text-xs">Loading invitation...</p>
        </div>
      ) : !invite ? (
        <div className="space-y-3 text-center py-4">
          <AlertCircle className="h-7 w-7 mx-auto text-state-error" />
          <h2 className="font-heading text-lg font-semibold text-text-primary">
            Invitation not found
          </h2>
          <p className="text-xs text-text-muted">
            This invite link is invalid or has been removed.
          </p>
          <div className="pt-2">
            <Link
              href="/editor"
              className="text-xs font-medium text-accent-primary-text hover:underline"
            >
              Go to workspace
            </Link>
          </div>
        </div>
      ) : invite.status !== 'pending' || isExpired ? (
        <div className="space-y-3 text-center py-4">
          <AlertCircle className="h-7 w-7 mx-auto text-text-muted" />
          <h2 className="font-heading text-lg font-semibold text-text-primary">
            {isExpired ? 'Invitation expired' : `Invitation ${invite.status}`}
          </h2>
          <p className="text-xs text-text-muted">
            Ask an admin of {invite.orgName} for a new invitation link.
          </p>
          <div className="pt-2">
            <Link
              href="/editor"
              className="text-xs font-medium text-accent-primary-text hover:underline"
            >
              Go to workspace
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <Building2 className="h-6 w-6 text-accent-primary-text shrink-0 mt-0.5" />
            <div>
              <h2 className="font-heading text-lg font-semibold text-text-primary">
                Join {invite.orgName}
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                {invite.invitedByName
                  ? `${invite.invitedByName} invited you to collaborate as ${invite.role === 'org:admin' ? 'Admin' : 'Member'}.`
                  : `You were invited to join as ${invite.role === 'org:admin' ? 'Admin' : 'Member'}.`}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-state-error/10 px-3.5 py-2.5 text-xs text-state-error"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isSignedIn ? (
            <div className="flex items-center justify-end gap-2 pt-2">
              <Link
                href="/editor"
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-text-muted hover:bg-white/[0.06] hover:text-text-primary transition-colors"
              >
                Cancel
              </Link>
              <EditorButton
                type="button"
                tone="primary"
                size="sm"
                disabled={accepting}
                onClick={() => void handleAccept()}
              >
                {accepting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Accept &amp; Join</span>
              </EditorButton>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <p className="text-xs text-text-secondary">
                Sign in or create an account to join this organization.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href={`/sign-in?redirect_url=${redirectParam}`}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-white/[0.06] text-xs font-medium text-text-primary hover:bg-white/[0.1] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href={`/sign-up?redirect_url=${redirectParam}`}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent-primary)_88%,white)_0%,var(--accent-primary)_100%)] text-xs font-semibold text-primary-foreground hover:brightness-110 transition-all"
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
