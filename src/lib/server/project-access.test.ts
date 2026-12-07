import { describe, it, expect, vi } from 'vitest'
import type { ConvexHttpClient } from 'convex/browser'
import { extractClerkClaims } from '@/lib/server/api-auth'
import {
  checkProjectAccess,
  getCurrentUserIdentity,
  requireWritableProject,
  resolveWritableRoomProject,
} from '@/lib/server/project-access'

describe('Clerk claim extraction & identity resolution', () => {
  it('supports both standard JWT claims and Clerk v2 compact o.id/o.rol claims', () => {
    expect(
      extractClerkClaims({
        email: 'alice@example.com',
        org_id: 'org_std',
        org_role: 'org:admin',
        full_name: 'Alice Admin',
        image_url: 'https://img.example.com/a.png',
      })
    ).toEqual({
      email: 'alice@example.com',
      orgId: 'org_std',
      orgRole: 'org:admin',
      displayName: 'Alice Admin',
      avatar: 'https://img.example.com/a.png',
    })

    expect(
      extractClerkClaims({
        email: 'bob@example.com',
        o: { id: 'org_compact', rol: 'org:member' },
        username: 'bob',
      })
    ).toEqual({
      email: 'bob@example.com',
      orgId: 'org_compact',
      orgRole: 'org:member',
      displayName: 'bob',
      avatar: null,
    })
  })

  it('resolves identity via injected auth reader including compact org claims', async () => {
    const fakeAuth = (async () => ({
      userId: 'user_42',
      orgId: null,
      sessionClaims: {
        aud: 'convex',
        email: 'dev@ghost.ai',
        o: { id: 'org_v2', rol: 'admin' },
      },
      getToken: vi.fn().mockResolvedValue('convex-jwt-42'),
    })) as unknown as Parameters<typeof getCurrentUserIdentity>[0]

    const identity = await getCurrentUserIdentity(fakeAuth)
    expect(identity).toEqual({
      userId: 'user_42',
      token: 'convex-jwt-42',
      email: 'dev@ghost.ai',
      orgId: 'org_v2',
    })
  })
})

describe('checkProjectAccess gatekeeper', () => {
  it('fails closed (returns null) when Convex query exceeds timeout', async () => {
    const slowQuery = vi.fn(
      () => new Promise<null>((resolve) => setTimeout(() => resolve(null), 100))
    )

    const result = await checkProjectAccess(
      'room-slow',
      { userId: 'user_1', token: 'tok', email: 'a@b.com', orgId: null },
      { queryByRoomId: slowQuery, timeoutMs: 15, internalSecret: 'sec' }
    )

    expect(result).toBeNull()
    expect(slowQuery).toHaveBeenCalledWith({
      roomId: 'room-slow',
      verifiedUserId: 'user_1',
      verifiedEmail: 'a@b.com',
      verifiedOrgId: undefined,
      internalSecret: 'sec',
    })
  })

  it('returns resolved project when query settles within timeout', async () => {
    const fastQuery = vi.fn(async () => ({
      _id: 'proj_fast',
      name: 'Fast Project',
      isReadOnly: false,
    }))

    const result = await checkProjectAccess(
      'room-fast',
      { userId: 'user_2', token: 'tok', email: 'b@c.com', orgId: 'org_9' },
      { queryByRoomId: fastQuery, timeoutMs: 200, internalSecret: 'sec' }
    )

    expect(result).toMatchObject({ _id: 'proj_fast', name: 'Fast Project', isReadOnly: false })
    expect(fastQuery).toHaveBeenCalledWith({
      roomId: 'room-fast',
      verifiedUserId: 'user_2',
      verifiedEmail: 'b@c.com',
      verifiedOrgId: 'org_9',
      internalSecret: 'sec',
    })
  })

  it('fails closed when the query adapter rejects', async () => {
    const failingQuery = vi.fn(async () => {
      throw new Error('Convex unreachable')
    })

    const result = await checkProjectAccess(
      'room-err',
      { userId: 'user_3', token: 'tok' },
      { queryByRoomId: failingQuery, timeoutMs: 100 }
    )
    expect(result).toBeNull()
  })
})

describe('API route precondition helpers', () => {
  it('resolveWritableRoomProject enforces room existence and write access', async () => {
    const mockConvex = {
      query: vi.fn(),
    } as unknown as ConvexHttpClient

    const missingInput = await resolveWritableRoomProject(mockConvex, {})
    expect(missingInput.ok).toBe(false)
    if (!missingInput.ok) expect(missingInput.response.status).toBe(400)

    ;(mockConvex.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      _id: 'proj_ro',
      isReadOnly: true,
    })
    const roResult = await resolveWritableRoomProject(mockConvex, { roomId: 'room-ro' })
    expect(roResult.ok).toBe(false)
    if (!roResult.ok) expect(roResult.response.status).toBe(403)

    ;(mockConvex.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      _id: 'proj_rw',
      isReadOnly: false,
    })
    const okResult = await resolveWritableRoomProject(mockConvex, { roomId: 'room-rw' })
    expect(okResult).toEqual({ ok: true, projectId: 'proj_rw' })
  })

  it('requireWritableProject distinguishes 404 missing from 403 read-only', async () => {
    const mockConvex = {
      query: vi.fn(),
    } as unknown as ConvexHttpClient

    ;(mockConvex.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null)
    const notFound = await requireWritableProject(mockConvex, 'proj_missing')
    expect(notFound.ok).toBe(false)
    if (!notFound.ok) expect(notFound.response.status).toBe(404)

    ;(mockConvex.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      _id: 'proj_ro',
      roomId: 'r1',
      isReadOnly: true,
    })
    const forbidden = await requireWritableProject(mockConvex, 'proj_ro')
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) expect(forbidden.response.status).toBe(403)

    ;(mockConvex.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      _id: 'proj_ok',
      roomId: 'r2',
      isReadOnly: false,
    })
    const allowed = await requireWritableProject(mockConvex, 'proj_ok')
    expect(allowed.ok).toBe(true)
  })
})
