import 'server-only'

import { auth } from '@clerk/nextjs/server'
import { ConvexHttpClient } from 'convex/browser'
import { NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { extractClerkClaims, resolveConvexToken } from '@/lib/server/api-auth'

export interface ProjectAccessAuthContext {
  userId?: string | null
  token?: string | null
  email?: string | null
  orgId?: string | null
}

export interface RoomProjectLookupResult {
  _id: string
  roomId?: string
  isReadOnly?: boolean
  [key: string]: unknown
}

export interface ProjectAccessDeps {
  getIdentity?: () => Promise<ProjectAccessAuthContext | null>
  queryByRoomId?: (args: {
    roomId: string
    verifiedUserId?: string
    verifiedEmail?: string
    verifiedOrgId?: string
    internalSecret?: string
  }) => Promise<RoomProjectLookupResult | null>
  timeoutMs?: number
  internalSecret?: string
}

const ACCESS_CHECK_TIMEOUT_MS = 4000
const MAX_CACHED_CLIENTS = 16

/**
 * ConvexHttpClients are cached per resolved Clerk token so repeated access
 * checks reuse one client instead of re-handshaking, while different users
 * never share auth state. Tokens are resolved fresh per request, so a cached
 * entry only ever matches while that exact JWT is still current.
 */
const convexClients = new Map<string, ConvexHttpClient>()

function getConvexClient(token: string | null, convexUrl: string): ConvexHttpClient {
  const cacheKey = token ?? 'anonymous'
  let client = convexClients.get(cacheKey)
  if (!client) {
    client = new ConvexHttpClient(convexUrl)
    if (token) client.setAuth(token)
    convexClients.set(cacheKey, client)
    if (convexClients.size > MAX_CACHED_CLIENTS) {
      const oldestKey = convexClients.keys().next().value
      if (oldestKey !== undefined) convexClients.delete(oldestKey)
    }
  }
  return client
}

export async function getCurrentUserIdentity(
  authReader: typeof auth = auth
): Promise<ProjectAccessAuthContext | null> {
  try {
    const { userId, orgId: authOrgId, sessionClaims, getToken } = await authReader()
    if (!userId) return null

    const rawClaims = sessionClaims as Record<string, unknown> | null | undefined
    const token = await resolveConvexToken(rawClaims, getToken)
    const claims = extractClerkClaims(rawClaims)

    return {
      userId,
      token,
      email: claims.email,
      orgId: authOrgId ?? claims.orgId,
    }
  } catch (error) {
    console.error('Error getting user identity:', error)
    return null
  }
}

/**
 * Resolves the project for a room together with the caller's access to it.
 * Returns null (fail-closed) when the project does not exist, the caller has
 * no access, or the Convex query does not settle within the timeout window -
 * callers must treat null as "no access".
 */
export async function checkProjectAccess(
  roomId: string,
  authContext?: ProjectAccessAuthContext,
  deps?: ProjectAccessDeps
) {
  try {
    const identity =
      authContext !== undefined
        ? authContext
        : await (deps?.getIdentity ? deps.getIdentity() : getCurrentUserIdentity())

    let queryByRoomId = deps?.queryByRoomId
    if (!queryByRoomId) {
      const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
      if (!convexUrl) {
        console.error('[checkProjectAccess] NEXT_PUBLIC_CONVEX_URL is not configured')
        return null
      }
      const client = getConvexClient(identity?.token ?? null, convexUrl)
      queryByRoomId = (args) =>
        client.query(api.projects.getByRoomId, args) as Promise<RoomProjectLookupResult | null>
    }

    const internalSecret = deps?.internalSecret ?? process.env.CONVEX_INTERNAL_SECRET
    const timeoutMs = deps?.timeoutMs ?? ACCESS_CHECK_TIMEOUT_MS

    const queryPromise = queryByRoomId({
      roomId,
      verifiedUserId: identity?.userId || undefined,
      verifiedEmail: identity?.email || undefined,
      verifiedOrgId: identity?.orgId || undefined,
      internalSecret: internalSecret || undefined,
    })

    // The losing side of the race below may still reject after the timeout
    // resolves; keep a no-op handler attached so that never becomes an
    // unhandled rejection.
    queryPromise.catch(() => {})

    let timer: ReturnType<typeof setTimeout> | undefined
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        console.warn(
          `[checkProjectAccess] Convex query timed out after ${timeoutMs}ms for room: ${roomId}`
        )
        resolve(null)
      }, timeoutMs)
    })

    try {
      return await Promise.race([queryPromise, timeoutPromise])
    } finally {
      clearTimeout(timer)
    }
  } catch (error) {
    console.error('Error checking project access:', error)
    return null
  }
}

/**
 * Resolves a writable `projectId` from either an explicit `projectId` or a
 * `roomId` lookup, enforcing edit access for `roomId` lookups.
 */
export async function resolveWritableRoomProject(
  convex: ConvexHttpClient,
  input: { projectId?: unknown; roomId?: unknown }
): Promise<{ ok: true; projectId: Id<'projects'> } | { ok: false; response: NextResponse }> {
  const explicitProjectId =
    typeof input.projectId === 'string' && input.projectId.trim() ? input.projectId.trim() : null

  if (explicitProjectId) {
    return { ok: true, projectId: explicitProjectId as Id<'projects'> }
  }

  const roomId = typeof input.roomId === 'string' && input.roomId.trim() ? input.roomId.trim() : null
  if (!roomId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'projectId or roomId is required' }, { status: 400 }),
    }
  }

  const project = await convex.query(api.projects.getByRoomId, { roomId })
  if (!project) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Project not found or unauthorized' }, { status: 403 }),
    }
  }
  if (project.isReadOnly) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: You do not have edit permission for this project' },
        { status: 403 }
      ),
    }
  }

  return { ok: true, projectId: project._id }
}

/**
 * Loads a project by ID and verifies the caller has write access (404 when
 * missing/inaccessible, 403 when read-only).
 */
export async function requireWritableProject(
  convex: ConvexHttpClient,
  projectId: string
): Promise<
  | {
      ok: true
      project: NonNullable<Awaited<ReturnType<ConvexHttpClient['query']>>> & {
        _id: Id<'projects'>
        roomId: string
        isReadOnly: boolean
      }
    }
  | { ok: false; response: NextResponse }
> {
  const project = await convex.query(api.projects.getById, {
    projectId: projectId as Id<'projects'>,
  })
  if (!project) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Project not found or unauthorized' }, { status: 404 }),
    }
  }
  if (project.isReadOnly) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: You do not have edit permission for this project' },
        { status: 403 }
      ),
    }
  }
  return { ok: true, project }
}
