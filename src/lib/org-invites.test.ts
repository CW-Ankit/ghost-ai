import { describe, expect, it, vi } from 'vitest'
import {
  acceptConvexInviteViaApi,
  acceptOrgInvite,
  findPendingInviteForOrg,
  reconcilePendingOrgInvites,
  resolveInviteTargetForOrg,
} from './org-invites'

describe('org-invites', () => {
  it('reconciles pending invites, deduping Clerk vs Convex and existing memberships', () => {
    const clerkInvites = [
      {
        id: 'clerk-1',
        status: 'pending',
        publicOrganizationData: { id: 'org-1', name: 'Acme' },
        accept: vi.fn(),
      },
      {
        id: 'clerk-done',
        status: 'accepted',
        publicOrganizationData: { id: 'org-9', name: 'Done Org' },
        accept: vi.fn(),
      },
    ]
    const convexInvites = [
      { _id: 'cvx-dup', orgId: 'org-1', orgName: 'Acme Dup' },
      { _id: 'cvx-member', orgId: 'org-2', orgName: 'Already In' },
      { _id: 'cvx-new', orgId: 'org-3', orgName: 'Beta Team' },
    ]
    const memberships = [{ organization: { id: 'org-2' } }]

    const result = reconcilePendingOrgInvites({
      clerkInvitations: clerkInvites,
      convexInvites,
      memberships,
    })

    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ key: 'clerk-1', source: 'clerk', orgId: 'org-1', orgName: 'Acme' })
    expect(result[1]).toMatchObject({ key: 'cvx-new', source: 'convex', orgId: 'org-3', orgName: 'Beta Team' })
  })

  it('prefers Clerk invite over Convex invite when resolving by orgId', () => {
    const clerkInvite = {
      id: 'clerk-1',
      status: 'pending',
      publicOrganizationData: { id: 'org-1', name: 'Acme' },
      accept: vi.fn(),
    }
    const target = resolveInviteTargetForOrg({
      clerkInvitations: [clerkInvite],
      convexInvites: [{ _id: 'cvx-1', orgId: 'org-1', orgName: 'Acme' }],
      orgId: 'org-1',
    })
    expect(target.source).toBe('clerk')
    expect(findPendingInviteForOrg({ clerkInvitations: [clerkInvite], orgId: 'org-1' })?.key).toBe('clerk-1')
  })

  it('accepts a Clerk invite, revalidates both lists, switches active org, and marks read', async () => {
    const calls: string[] = []
    const clerkInvite = {
      id: 'clerk-1',
      status: 'pending',
      publicOrganizationData: { id: 'org-1', name: 'Acme' },
      accept: vi.fn(async () => {
        calls.push('accept')
      }),
    }

    const result = await acceptOrgInvite(
      { source: 'clerk', invite: clerkInvite },
      {
        revalidateMemberships: async () => calls.push('revalMembers'),
        revalidateInvitations: async () => calls.push('revalInvites'),
        setActiveOrganization: async (orgId) => calls.push(`setActive:${orgId}`),
        markNotificationRead: async () => {
          calls.push('markRead')
          throw new Error('non-fatal')
        },
      }
    )

    expect(result).toEqual({
      ok: true,
      status: 'joined',
      orgId: 'org-1',
      orgName: 'Acme',
    })
    expect(calls).toEqual([
      'accept',
      'revalMembers',
      'revalInvites',
      'setActive:org-1',
      'markRead',
    ])
  })

  it('accepts a Convex invite via adapter and handles API errors cleanly', async () => {
    const revalidateMemberships = vi.fn(async () => {})
    const setActiveOrganization = vi.fn(async () => {})
    const markNotificationRead = vi.fn(async () => {})

    const okResult = await acceptOrgInvite(
      { source: 'convex', inviteId: 'cvx-1', fallbackOrgName: 'Fallback' },
      {
        acceptConvexInvite: async () => ({ ok: true, orgId: 'org-3', orgName: 'Beta Team' }),
        revalidateMemberships,
        setActiveOrganization,
        markNotificationRead,
      }
    )
    expect(okResult).toEqual({
      ok: true,
      status: 'joined',
      orgId: 'org-3',
      orgName: 'Beta Team',
    })
    expect(revalidateMemberships).toHaveBeenCalledTimes(1)
    expect(setActiveOrganization).toHaveBeenCalledWith('org-3')
    expect(markNotificationRead).toHaveBeenCalledTimes(1)

    const errResult = await acceptOrgInvite(
      { source: 'convex', token: 'bad-token' },
      {
        acceptConvexInvite: async () => ({ ok: false, error: 'Invitation expired' }),
        revalidateMemberships,
        setActiveOrganization,
      }
    )
    expect(errResult).toEqual({
      ok: false,
      status: 'error',
      error: 'Invitation expired',
    })
    expect(revalidateMemberships).toHaveBeenCalledTimes(1)
  })

  it('handles stale notifications with membership fallback and markRead', async () => {
    const markNotificationRead = vi.fn(async () => {})
    const setActiveOrganization = vi.fn(async () => {})

    const memberResult = await acceptOrgInvite(
      { source: 'stale', orgId: 'org-member' },
      {
        memberships: [{ organization: { id: 'org-member' } }],
        markNotificationRead,
        setActiveOrganization,
      }
    )
    expect(memberResult).toEqual({
      ok: true,
      status: 'already_member',
      orgId: 'org-member',
      orgName: 'workspace',
    })
    expect(markNotificationRead).toHaveBeenCalledTimes(1)
    expect(setActiveOrganization).toHaveBeenCalledWith('org-member')

    const staleResult = await acceptOrgInvite(
      { source: 'stale', orgId: 'org-missing' },
      {
        memberships: [],
        markNotificationRead,
        setActiveOrganization,
      }
    )
    expect(staleResult).toEqual({
      ok: false,
      status: 'stale',
      error: 'This workspace invitation is no longer pending.',
    })
  })

  it('wraps fetch in acceptConvexInviteViaApi for success, non-2xx, and network failure', async () => {
    const okFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ orgId: 'org-9', orgName: 'Nova' }),
    })) as unknown as typeof fetch
    expect(await acceptConvexInviteViaApi({ token: 't1' }, okFetch)).toEqual({
      ok: true,
      orgId: 'org-9',
      orgName: 'Nova',
    })

    const failFetch = vi.fn(async () => ({
      ok: false,
      json: async () => ({ error: 'Already accepted' }),
    })) as unknown as typeof fetch
    expect(await acceptConvexInviteViaApi({ inviteId: 'i1' }, failFetch)).toEqual({
      ok: false,
      error: 'Already accepted',
    })

    const throwFetch = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    expect(await acceptConvexInviteViaApi({ token: 't2' }, throwFetch)).toEqual({
      ok: false,
      error: 'Could not accept invitation',
    })
  })
})
