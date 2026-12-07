import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockAuth = vi.fn()
const mockCurrentUser = vi.fn()
const mockQuery = vi.fn()
const mockAllow = vi.fn()
const mockAuthorize = vi.fn()
const mockPrepareSession = vi.fn()

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => mockAuth(),
  currentUser: () => mockCurrentUser(),
}))

vi.mock('convex/browser', () => ({
  ConvexHttpClient: class {
    setAuth = vi.fn()
    query = mockQuery
  },
}))

vi.mock('@/lib/server/liveblocks', () => ({
  getCursorColor: () => '#00c8d4',
  getLiveblocksClient: () => ({
    prepareSession: mockPrepareSession,
  }),
}))

import { POST } from './route'

describe('POST /api/liveblocks-auth public & member room access', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.NEXT_PUBLIC_CONVEX_URL = 'https://example.convex.cloud'
    process.env.CONVEX_INTERNAL_SECRET = 'internal-secret-xyz'

    mockAuthorize.mockResolvedValue({
      status: 200,
      body: JSON.stringify({ token: 'lb-session-token' }),
    })
    mockPrepareSession.mockReturnValue({
      READ_ACCESS: ['room:read', 'room:presence:write', 'comments:read'],
      FULL_ACCESS: ['room:write'],
      allow: mockAllow,
      authorize: mockAuthorize,
    })
  })

  it('grants READ_ACCESS to unauthenticated guests on VIEW_ONLY rooms', async () => {
    mockAuth.mockResolvedValueOnce({ userId: null, sessionClaims: null, getToken: vi.fn() })
    mockQuery.mockResolvedValueOnce({
      _id: 'proj_public',
      roomId: 'room-public',
      isReadOnly: true,
    })

    const res = await POST(
      new Request('http://localhost:3000/api/liveblocks-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: 'room-public' }),
      })
    )

    expect(res.status).toBe(200)
    expect(mockPrepareSession).toHaveBeenCalledWith(
      expect.stringMatching(/^guest-/),
      expect.objectContaining({
        userInfo: expect.objectContaining({ displayName: 'Guest Viewer' }),
      })
    )
    expect(mockAllow).toHaveBeenCalledWith('room-public', [
      'room:read',
      'room:presence:write',
      'comments:read',
    ])
  })

  it('returns 404 when project is inaccessible or private for unauthenticated caller', async () => {
    mockAuth.mockResolvedValueOnce({ userId: null, sessionClaims: null, getToken: vi.fn() })
    mockQuery.mockResolvedValueOnce(null)

    const res = await POST(
      new Request('http://localhost:3000/api/liveblocks-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: 'room-private' }),
      })
    )

    expect(res.status).toBe(404)
    expect(mockPrepareSession).not.toHaveBeenCalled()
  })

  it('grants FULL_ACCESS to authenticated org members including Clerk v2 compact o.id claims', async () => {
    mockAuth.mockResolvedValueOnce({
      userId: 'user_org_1',
      orgId: null,
      sessionClaims: {
        aud: 'convex',
        email: 'member@acme.com',
        full_name: 'Acme Member',
        image_url: 'https://img.example.com/u.png',
        o: { id: 'org_acme_v2', rol: 'org:member' },
      },
      getToken: vi.fn().mockResolvedValue('convex-jwt'),
    })
    mockQuery.mockResolvedValueOnce({
      _id: 'proj_org',
      roomId: 'room-org',
      isReadOnly: false,
    })

    const res = await POST(
      new Request('http://localhost:3000/api/liveblocks-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: 'room-org' }),
      })
    )

    expect(res.status).toBe(200)
    expect(mockQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        roomId: 'room-org',
        verifiedUserId: 'user_org_1',
        verifiedEmail: 'member@acme.com',
        verifiedOrgId: 'org_acme_v2',
        internalSecret: 'internal-secret-xyz',
      })
    )
    expect(mockAllow).toHaveBeenCalledWith('room-org', ['room:write'])
  })
})
