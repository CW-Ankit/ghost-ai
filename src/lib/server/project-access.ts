import 'server-only'

import { auth } from '@clerk/nextjs/server'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '@/convex/_generated/api'
import { resolveConvexToken } from '@/lib/server/api-auth'

export interface ProjectAccessAuthContext {
  userId?: string | null
  token?: string | null
  email?: string | null
  orgId?: string | null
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

export async function getCurrentUserIdentity(): Promise<ProjectAccessAuthContext | null> {
  try {
    const { userId, sessionClaims, getToken } = await auth()
    if (!userId) return null

    const token = await resolveConvexToken(
      sessionClaims as Record<string, unknown> | null | undefined,
      getToken
    )

    const claims = sessionClaims as Record<string, unknown> | null | undefined
    const email = typeof claims?.email === 'string' ? claims.email : null
    const rawOrgId = claims?.org_id ?? claims?.orgId
    const orgId = typeof rawOrgId === 'string' && rawOrgId ? rawOrgId : null

    return { userId, token, email, orgId }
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
export async function checkProjectAccess(roomId: string, authContext?: ProjectAccessAuthContext) {
  try {
    const identity = authContext !== undefined ? authContext : await getCurrentUserIdentity()

    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
    if (!convexUrl) {
      console.error('[checkProjectAccess] NEXT_PUBLIC_CONVEX_URL is not configured')
      return null
    }

    const client = getConvexClient(identity?.token ?? null, convexUrl)
    const internalSecret = process.env.CONVEX_INTERNAL_SECRET

    const queryPromise = client.query(api.projects.getByRoomId, {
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
          `[checkProjectAccess] Convex query timed out after ${ACCESS_CHECK_TIMEOUT_MS}ms for room: ${roomId}`
        )
        resolve(null)
      }, ACCESS_CHECK_TIMEOUT_MS)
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
