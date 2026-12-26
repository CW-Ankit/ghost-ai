export interface ClerkPendingInviteLike {
  id: string
  status?: string
  publicOrganizationData?: {
    id?: string
    name?: string
  } | null
  accept: () => Promise<unknown>
}

export interface ConvexPendingInviteLike {
  _id: string
  orgId: string
  orgName: string
}

export interface OrgMembershipLike {
  organization: {
    id: string
  }
}

export type PendingOrgInvite =
  | {
      key: string
      source: 'clerk'
      orgId?: string
      orgName: string
      clerkInvite: ClerkPendingInviteLike
    }
  | {
      key: string
      source: 'convex'
      orgId: string
      orgName: string
      convexInvite: ConvexPendingInviteLike
    }

export type AcceptOrgInviteTarget =
  | { source: 'clerk'; invite: ClerkPendingInviteLike; fallbackOrgName?: string }
  | { source: 'convex'; inviteId?: string; token?: string; fallbackOrgName?: string }
  | { source: 'stale'; orgId?: string }

export interface ConvexInviteApiResult {
  ok: boolean
  orgId?: string
  orgName?: string
  error?: string
}

export interface OrgInviteAcceptanceAdapters {
  acceptConvexInvite?: (payload: {
    inviteId?: string
    token?: string
  }) => Promise<ConvexInviteApiResult>
  revalidateMemberships?: () => Promise<unknown>
  revalidateInvitations?: () => Promise<unknown>
  setActiveOrganization?: (orgId: string) => Promise<unknown>
  markNotificationRead?: () => Promise<unknown>
  memberships?: ReadonlyArray<OrgMembershipLike>
}

export type AcceptOrgInviteResult =
  | {
      ok: true
      status: 'joined' | 'already_member'
      orgId?: string
      orgName: string
    }
  | {
      ok: false
      status: 'error' | 'stale'
      error: string
    }

const DEFAULT_ACCEPT_ERROR = 'Could not accept invitation'
const STALE_INVITE_MESSAGE = 'This workspace invitation is no longer pending.'

function extractErrorMessage(err: unknown): string {
  if (!err) return DEFAULT_ACCEPT_ERROR
  if (typeof err === 'string' && err.trim()) return err
  if (typeof err === 'object') {
    const record = err as Record<string, unknown>
    if (typeof record.longMessage === 'string' && record.longMessage.trim()) {
      return record.longMessage
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message
    }
    if (Array.isArray(record.errors) && record.errors.length > 0) {
      return extractErrorMessage(record.errors[0])
    }
  }
  return DEFAULT_ACCEPT_ERROR
}

export async function acceptConvexInviteViaApi(
  payload: { inviteId?: string; token?: string },
  fetchImpl: typeof fetch = fetch
): Promise<ConvexInviteApiResult> {
  try {
    const res = await fetchImpl('/api/organizations/invites/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as {
      error?: string
      orgId?: string
      orgName?: string
    }
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || DEFAULT_ACCEPT_ERROR,
      }
    }
    return {
      ok: true,
      orgId: data.orgId,
      orgName: data.orgName,
    }
  } catch {
    return {
      ok: false,
      error: DEFAULT_ACCEPT_ERROR,
    }
  }
}

export function reconcilePendingOrgInvites({
  clerkInvitations = [],
  convexInvites = [],
  memberships = [],
}: {
  clerkInvitations?: ReadonlyArray<ClerkPendingInviteLike>
  convexInvites?: ReadonlyArray<ConvexPendingInviteLike>
  memberships?: ReadonlyArray<OrgMembershipLike>
}): PendingOrgInvite[] {
  const memberOrgIds = new Set(memberships.map((m) => m.organization.id))
  const clerkPending = clerkInvitations.filter((inv) => inv.status === 'pending')
  const clerkOrgIds = new Set(
    clerkPending
      .map((inv) => inv.publicOrganizationData?.id)
      .filter((id): id is string => Boolean(id))
  )

  const items: PendingOrgInvite[] = clerkPending.map((inv) => ({
    key: inv.id,
    source: 'clerk',
    orgId: inv.publicOrganizationData?.id,
    orgName: inv.publicOrganizationData?.name || 'Workspace invite',
    clerkInvite: inv,
  }))

  for (const inv of convexInvites) {
    if (clerkOrgIds.has(inv.orgId) || memberOrgIds.has(inv.orgId)) continue
    items.push({
      key: inv._id,
      source: 'convex',
      orgId: inv.orgId,
      orgName: inv.orgName,
      convexInvite: inv,
    })
  }

  return items
}

export function resolveInviteTargetForOrg({
  clerkInvitations = [],
  convexInvites = [],
  orgId,
}: {
  clerkInvitations?: ReadonlyArray<ClerkPendingInviteLike>
  convexInvites?: ReadonlyArray<ConvexPendingInviteLike>
  orgId?: string
}): AcceptOrgInviteTarget {
  const clerkPending = clerkInvitations.filter((inv) => inv.status === 'pending')
  const clerkInvite = orgId
    ? clerkPending.find((inv) => inv.publicOrganizationData?.id === orgId)
    : clerkPending[0]

  if (clerkInvite) {
    return {
      source: 'clerk',
      invite: clerkInvite,
      fallbackOrgName: clerkInvite.publicOrganizationData?.name,
    }
  }

  const convexInvite = orgId
    ? convexInvites.find((inv) => inv.orgId === orgId)
    : convexInvites[0]

  if (convexInvite) {
    return {
      source: 'convex',
      inviteId: convexInvite._id,
      fallbackOrgName: convexInvite.orgName,
    }
  }

  return { source: 'stale', orgId }
}

export function findPendingInviteForOrg({
  clerkInvitations = [],
  convexInvites = [],
  orgId,
}: {
  clerkInvitations?: ReadonlyArray<ClerkPendingInviteLike>
  convexInvites?: ReadonlyArray<ConvexPendingInviteLike>
  orgId?: string
}): PendingOrgInvite | undefined {
  if (!orgId) return undefined
  const clerkInvite = clerkInvitations.find(
    (inv) => inv.status === 'pending' && inv.publicOrganizationData?.id === orgId
  )
  if (clerkInvite) {
    return {
      key: clerkInvite.id,
      source: 'clerk',
      orgId,
      orgName: clerkInvite.publicOrganizationData?.name || 'Workspace invite',
      clerkInvite,
    }
  }
  const convexInvite = convexInvites.find((inv) => inv.orgId === orgId)
  if (convexInvite) {
    return {
      key: convexInvite._id,
      source: 'convex',
      orgId: convexInvite.orgId,
      orgName: convexInvite.orgName,
      convexInvite,
    }
  }
  return undefined
}

async function safeMarkRead(markNotificationRead?: () => Promise<unknown>): Promise<void> {
  if (!markNotificationRead) return
  try {
    await markNotificationRead()
  } catch {
    // Notification read-state cleanup must never fail an accepted invite.
  }
}

export async function acceptOrgInvite(
  target: AcceptOrgInviteTarget,
  adapters: OrgInviteAcceptanceAdapters = {}
): Promise<AcceptOrgInviteResult> {
  if (target.source === 'stale') {
    await safeMarkRead(adapters.markNotificationRead)
    if (target.orgId && adapters.setActiveOrganization) {
      const alreadyMember = (adapters.memberships ?? []).some(
        (m) => m.organization.id === target.orgId
      )
      if (alreadyMember) {
        await adapters.setActiveOrganization(target.orgId)
        return {
          ok: true,
          status: 'already_member',
          orgId: target.orgId,
          orgName: 'workspace',
        }
      }
    }
    return {
      ok: false,
      status: 'stale',
      error: STALE_INVITE_MESSAGE,
    }
  }

  if (target.source === 'clerk') {
    try {
      await target.invite.accept()
      await adapters.revalidateMemberships?.()
      await adapters.revalidateInvitations?.()
      const orgId = target.invite.publicOrganizationData?.id
      if (orgId && adapters.setActiveOrganization) {
        await adapters.setActiveOrganization(orgId)
      }
      await safeMarkRead(adapters.markNotificationRead)
      return {
        ok: true,
        status: 'joined',
        orgId,
        orgName: target.fallbackOrgName || target.invite.publicOrganizationData?.name || 'workspace',
      }
    } catch (err) {
      return {
        ok: false,
        status: 'error',
        error: extractErrorMessage(err),
      }
    }
  }

  const acceptConvex = adapters.acceptConvexInvite ?? acceptConvexInviteViaApi
  const apiResult = await acceptConvex({
    ...(target.inviteId ? { inviteId: target.inviteId } : {}),
    ...(target.token ? { token: target.token } : {}),
  })
  if (!apiResult.ok) {
    return {
      ok: false,
      status: 'error',
      error: apiResult.error || DEFAULT_ACCEPT_ERROR,
    }
  }

  await adapters.revalidateMemberships?.()
  if (apiResult.orgId && adapters.setActiveOrganization) {
    await adapters.setActiveOrganization(apiResult.orgId)
  }
  await safeMarkRead(adapters.markNotificationRead)
  return {
    ok: true,
    status: 'joined',
    orgId: apiResult.orgId,
    orgName: apiResult.orgName || target.fallbackOrgName || 'workspace',
  }
}
