'use client'

import React, { useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useOrganization, useOrganizationList, useUser } from '@clerk/nextjs'
import { useQuery } from 'convex/react'
import { Check, ChevronsUpDown, Loader2, Plus, Settings, UserPlus } from 'lucide-react'
import { api } from '@/convex/_generated/api'
import { cn } from '@/lib/utils'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { extractClerkError, formatOrgRole, GhostAvatar } from './clerk-shared'
import { EditorButton } from '@/components/ui/editor-button'
import { GhostCreateOrgDialog } from './org-dialogs'
import { GhostOrganizationDialog, type OrganizationDialogTab } from './org-profile-dialog'
import { toast } from 'sonner'

export function GhostOrgSwitcher({ className }: { className?: string }) {
  const router = useRouter()
  const { user } = useUser()
  const { organization, membership } = useOrganization()
  const { isLoaded, setActive, userMemberships, userInvitations } = useOrganizationList({
    userMemberships: { infinite: true },
    userInvitations: { infinite: true },
  })
  const convexInvites = useQuery(api.orgInvites.listMinePending)

  const [open, setOpen] = useState(false)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [acceptingInviteId, setAcceptingInviteId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [orgOpen, setOrgOpen] = useState(false)
  const [orgTab, setOrgTab] = useState<OrganizationDialogTab>('default')

  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const triggerId = useId()

  if (!isLoaded) {
    return <div className="h-10 w-full rounded-xl bg-white/[0.04] animate-pulse" />
  }

  const personalLabel = user?.fullName || user?.firstName || user?.username || 'Personal workspace'
  const activeName = organization ? organization.name : personalLabel
  const activeSubtitle = organization ? formatOrgRole(membership?.role) : 'Personal workspace'
  const orgMemberships = userMemberships.data || []
  const clerkPendingInvites = (userInvitations.data || []).filter((inv) => inv.status === 'pending')
  const convexPendingInvites = (convexInvites || []).filter(
    (inv) =>
      !clerkPendingInvites.some((c) => c.publicOrganizationData?.id === inv.orgId) &&
      !orgMemberships.some((m) => m.organization.id === inv.orgId)
  )
  const hasAnyPendingInvites = clerkPendingInvites.length > 0 || convexPendingInvites.length > 0
  const isOrgAdmin = membership?.role === 'org:admin'

  const handleSelectWorkspace = async (orgId: string | null) => {
    if (!setActive) return
    const targetKey = orgId ?? '__personal__'
    setSwitchingId(targetKey)
    try {
      await setActive({ organization: orgId })
      setOpen(false)
      router.push('/editor')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not switch workspace'))
    } finally {
      setSwitchingId(null)
    }
  }

  const handleAcceptInvite = async (inviteId: string) => {
    const clerkTarget = clerkPendingInvites.find((inv) => inv.id === inviteId)
    if (clerkTarget) {
      setAcceptingInviteId(inviteId)
      try {
        await clerkTarget.accept()
        await userMemberships.revalidate?.()
        await userInvitations.revalidate?.()
        if (setActive && clerkTarget.publicOrganizationData?.id) {
          await setActive({ organization: clerkTarget.publicOrganizationData.id })
        }
        toast.success(`Joined ${clerkTarget.publicOrganizationData?.name || 'workspace'}`)
        setOpen(false)
        router.push('/editor')
      } catch (err) {
        toast.error(extractClerkError(err, 'Could not accept invitation'))
      } finally {
        setAcceptingInviteId(null)
      }
      return
    }

    const convexTarget = convexPendingInvites.find((inv) => inv._id === inviteId)
    if (!convexTarget) return
    setAcceptingInviteId(inviteId)
    try {
      const res = await fetch('/api/organizations/invites/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteId: convexTarget._id }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        orgId?: string
        orgName?: string
      }
      if (!res.ok) {
        toast.error(data.error || 'Could not accept invitation')
        return
      }
      await userMemberships.revalidate?.()
      if (setActive && data.orgId) {
        await setActive({ organization: data.orgId })
      }
      toast.success(`Joined ${data.orgName || convexTarget.orgName}`)
      setOpen(false)
      router.push('/editor')
    } catch {
      toast.error('Could not accept invitation')
    } finally {
      setAcceptingInviteId(null)
    }
  }

  return (
    <div className={cn('relative w-full', className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
          'hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-primary',
          open && 'bg-white/[0.07]'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {organization ? (
            <GhostAvatar
              imageUrl={organization.imageUrl}
              hasImage={organization.hasImage}
              name={organization.name}
              size="sm"
              shape="rounded"
              isOrg
            />
          ) : (
            <GhostAvatar
              imageUrl={user?.imageUrl}
              hasImage={user?.hasImage}
              name={personalLabel}
              size="sm"
              shape="rounded"
            />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-text-primary truncate">{activeName}</div>
            <div className="text-[11px] text-text-muted truncate">{activeSubtitle}</div>
          </div>
        </div>
        <ChevronsUpDown className="h-3.5 w-3.5 text-text-muted shrink-0" />
      </button>

      <AnchoredPopup
        open={open}
        onOpenChange={setOpen}
        anchorRef={triggerRef}
        align="start"
        minWidth={276}
        maxWidth={312}
        matchAnchorWidth
        enableArrowNavigation
        id={panelId}
        ariaLabelledBy={triggerId}
        className="p-2"
      >
        <div className="space-y-1">
          <div className="px-2 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            Workspaces
          </div>

          {/* Personal Workspace */}
          <button
            type="button"
            disabled={Boolean(switchingId)}
            onClick={() => handleSelectWorkspace(null)}
            className={cn(
              'w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
              !organization
                ? 'bg-white/[0.08] text-text-primary'
                : 'text-text-secondary hover:bg-white/[0.05] hover:text-text-primary'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <GhostAvatar
                imageUrl={user?.imageUrl}
                hasImage={user?.hasImage}
                name={personalLabel}
                size="xs"
                shape="rounded"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">{personalLabel}</div>
                <div className="text-[10px] text-text-muted">Personal workspace</div>
              </div>
            </div>
            {switchingId === '__personal__' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7ecbd4] shrink-0" />
            ) : (
              !organization && <Check className="h-3.5 w-3.5 text-[#7ecbd4] shrink-0" />
            )}
          </button>

          {/* Team Organizations */}
          {orgMemberships.length > 0 && (
            <GhostScrollArea
              orientation="vertical"
              className="max-h-48"
              viewportClassName="max-h-48 pr-1"
            >
              <div className="space-y-0.5">
              {orgMemberships.map((mem) => {
                const org = mem.organization
                const isCurrent = organization?.id === org.id
                return (
                  <button
                    key={mem.id}
                    type="button"
                    disabled={Boolean(switchingId)}
                    onClick={() => handleSelectWorkspace(org.id)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
                      isCurrent
                        ? 'bg-white/[0.08] text-text-primary'
                        : 'text-text-secondary hover:bg-white/[0.05] hover:text-text-primary'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GhostAvatar
                        imageUrl={org.imageUrl}
                        hasImage={org.hasImage}
                        name={org.name}
                        size="xs"
                        shape="rounded"
                        isOrg
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{org.name}</div>
                        <div className="text-[10px] text-text-muted truncate">
                          {mem.roleName || formatOrgRole(mem.role)}
                        </div>
                      </div>
                    </div>
                    {switchingId === org.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7ecbd4] shrink-0" />
                    ) : (
                      isCurrent && <Check className="h-3.5 w-3.5 text-[#7ecbd4] shrink-0" />
                    )}
                  </button>
                )
              })}
              {userMemberships.hasNextPage && (
                <button
                  type="button"
                  onClick={() => userMemberships.fetchNext?.()}
                  className="w-full py-1.5 text-center text-[11px] font-medium text-[#7ecbd4] hover:underline cursor-pointer"
                >
                  Load more workspaces
                </button>
              )}
              </div>
            </GhostScrollArea>
          )}

          {/* Pending Invites */}
          {hasAnyPendingInvites && (
            <div className="pt-1.5 space-y-1">
              <div className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">
                Invitations
              </div>
              <div className="space-y-1">
                {clerkPendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5"
                  >
                    <span className="text-xs text-text-primary truncate">
                      {inv.publicOrganizationData?.name || 'Workspace invite'}
                    </span>
                    <EditorButton
                      type="button"
                      tone="primarySoft"
                      size="xs"
                      disabled={acceptingInviteId === inv.id}
                      onClick={() => handleAcceptInvite(inv.id)}
                      className="h-6 px-2 text-[11px]"
                    >
                      {acceptingInviteId === inv.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        'Join'
                      )}
                    </EditorButton>
                  </div>
                ))}
                {convexPendingInvites.map((inv) => (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5"
                  >
                    <span className="text-xs text-text-primary truncate">{inv.orgName}</span>
                    <EditorButton
                      type="button"
                      tone="primarySoft"
                      size="xs"
                      disabled={acceptingInviteId === inv._id}
                      onClick={() => handleAcceptInvite(inv._id)}
                      className="h-6 px-2 text-[11px]"
                    >
                      {acceptingInviteId === inv._id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        'Join'
                      )}
                    </EditorButton>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-1.5 space-y-0.5">
            {organization && isOrgAdmin && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setOrgTab('invite')
                  setOrgOpen(true)
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.06] hover:text-text-primary transition-colors cursor-pointer"
              >
                <UserPlus className="h-4 w-4 text-text-muted shrink-0" />
                <span>Invite members</span>
              </button>
            )}

            {organization && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setOrgTab('default')
                  setOrgOpen(true)
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.06] hover:text-text-primary transition-colors cursor-pointer"
              >
                <Settings className="h-4 w-4 text-text-muted shrink-0" />
                <span>Manage Workspace</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setCreateOpen(true)
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#8ee0ea] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Create Organization</span>
            </button>
          </div>
        </div>
      </AnchoredPopup>

      <GhostCreateOrgDialog open={createOpen} onOpenChange={setCreateOpen} />
      <GhostOrganizationDialog open={orgOpen} onOpenChange={setOrgOpen} initialTab={orgTab} />
    </div>
  )
}
