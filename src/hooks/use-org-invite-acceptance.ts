'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useOrganizationList } from '@clerk/nextjs'
import { useMutation, useQuery } from 'convex/react'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import {
  acceptOrgInvite,
  findPendingInviteForOrg,
  reconcilePendingOrgInvites,
  resolveInviteTargetForOrg,
  type AcceptOrgInviteResult,
  type PendingOrgInvite,
} from '@/lib/org-invites'

interface UseOrgInviteAcceptanceOptions {
  /** Skip querying pending invites (e.g. token acceptance page). */
  loadPending?: boolean
  onAccepted?: (result: Extract<AcceptOrgInviteResult, { ok: true }>) => void
}

export function useOrgInviteAcceptance(options: UseOrgInviteAcceptanceOptions = {}) {
  const { loadPending = true, onAccepted } = options
  const router = useRouter()
  const { isLoaded, setActive, userMemberships, userInvitations } = useOrganizationList({
    userMemberships: { infinite: true },
    ...(loadPending ? { userInvitations: { infinite: true } } : {}),
  })
  const convexInvites = useQuery(api.orgInvites.listMinePending, loadPending ? {} : 'skip')
  const markRead = useMutation(api.notifications.markRead)
  const [acceptingKey, setAcceptingKey] = useState<string | null>(null)

  const clerkInvitations = useMemo(
    () => (loadPending ? (userInvitations?.data ?? []) : []),
    [loadPending, userInvitations?.data]
  )
  const memberships = useMemo(() => userMemberships.data ?? [], [userMemberships.data])

  const pendingInvites = useMemo(
    () =>
      reconcilePendingOrgInvites({
        clerkInvitations,
        convexInvites: convexInvites ?? [],
        memberships,
      }),
    [clerkInvitations, convexInvites, memberships]
  )

  const finishAccepted = useCallback(
    (result: Extract<AcceptOrgInviteResult, { ok: true }>) => {
      if (result.status === 'joined') {
        toast.success(`Joined ${result.orgName}`)
      }
      onAccepted?.(result)
      router.push('/editor')
    },
    [onAccepted, router]
  )

  const acceptPendingInvite = useCallback(
    async (invite: PendingOrgInvite) => {
      setAcceptingKey(invite.key)
      try {
        const result = await acceptOrgInvite(
          invite.source === 'clerk'
            ? { source: 'clerk', invite: invite.clerkInvite, fallbackOrgName: invite.orgName }
            : {
                source: 'convex',
                inviteId: invite.convexInvite._id,
                fallbackOrgName: invite.orgName,
              },
          {
            revalidateMemberships: () =>
              Promise.resolve(userMemberships.revalidate?.()),
            revalidateInvitations: () =>
              Promise.resolve(userInvitations?.revalidate?.()),
            setActiveOrganization: setActive
              ? (orgId) => setActive({ organization: orgId })
              : undefined,
            memberships,
          }
        )
        if (!result.ok) {
          toast.error(result.error)
          return result
        }
        finishAccepted(result)
        return result
      } finally {
        setAcceptingKey(null)
      }
    },
    [finishAccepted, memberships, setActive, userInvitations, userMemberships]
  )

  const acceptForNotification = useCallback(
    async (notificationId: Id<'notifications'>, orgId?: string) => {
      setAcceptingKey(notificationId)
      try {
        const target = resolveInviteTargetForOrg({
          clerkInvitations,
          convexInvites: convexInvites ?? [],
          orgId,
        })
        const result = await acceptOrgInvite(target, {
          revalidateMemberships: () =>
            Promise.resolve(userMemberships.revalidate?.()),
          revalidateInvitations: () =>
            Promise.resolve(userInvitations?.revalidate?.()),
          setActiveOrganization: setActive
            ? (nextOrgId) => setActive({ organization: nextOrgId })
            : undefined,
          markNotificationRead: () => markRead({ notificationId }),
          memberships,
        })
        if (!result.ok) {
          if (result.status === 'stale') {
            toast.info(result.error)
          } else {
            toast.error(result.error)
          }
          return result
        }
        finishAccepted(result)
        return result
      } finally {
        setAcceptingKey(null)
      }
    },
    [
      clerkInvitations,
      convexInvites,
      finishAccepted,
      markRead,
      memberships,
      setActive,
      userInvitations,
      userMemberships,
    ]
  )

  const acceptByToken = useCallback(
    async (token: string) => {
      setAcceptingKey(token)
      try {
        const result = await acceptOrgInvite(
          { source: 'convex', token },
          {
            revalidateMemberships: () =>
              Promise.resolve(userMemberships.revalidate?.()),
            setActiveOrganization: setActive
              ? (orgId) => setActive({ organization: orgId })
              : undefined,
            memberships,
          }
        )
        if (result.ok) {
          finishAccepted(result)
        }
        return result
      } finally {
        setAcceptingKey(null)
      }
    },
    [finishAccepted, memberships, setActive, userMemberships]
  )

  const findPendingForOrg = useCallback(
    (orgId?: string) =>
      findPendingInviteForOrg({
        clerkInvitations,
        convexInvites: convexInvites ?? [],
        orgId,
      }),
    [clerkInvitations, convexInvites]
  )

  return {
    isLoaded,
    pendingInvites,
    acceptingKey,
    acceptPendingInvite,
    acceptForNotification,
    acceptByToken,
    findPendingForOrg,
    userMemberships,
    userInvitations,
    setActive,
  }
}
