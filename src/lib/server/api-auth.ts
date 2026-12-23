import 'server-only'

import { auth } from '@clerk/nextjs/server'
import { get as getBlob, put as putBlob } from '@vercel/blob'
import { ConvexHttpClient } from 'convex/browser'
import { NextResponse } from 'next/server'
import { extractClerkOrgContext } from '@/convex/lib/claims'
import { reportError } from '@/lib/error-reporting'

export interface ClerkClaimsSummary {
  email: string | null
  orgId: string | null
  orgRole: string | null
  displayName: string | null
  avatar: string | null
}

function readClaimString(
  source: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string | null {
  if (!source) return null
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }
  return null
}

/**
 * Extracts identity/org claims from Clerk sessionClaims, supporting both
 * standard JWT claims (`org_id`, `org_role`) and Clerk Session Token v2
 * compact organization claims (`o.id`, `o.rol`).
 */
export function extractClerkClaims(
  sessionClaims: Record<string, unknown> | null | undefined
): ClerkClaimsSummary {
  if (!sessionClaims || typeof sessionClaims !== 'object') {
    return { email: null, orgId: null, orgRole: null, displayName: null, avatar: null }
  }

  const orgCtx = extractClerkOrgContext(sessionClaims)

  return {
    email: readClaimString(sessionClaims, 'email'),
    orgId: orgCtx.orgId,
    orgRole: orgCtx.orgRole,
    displayName: readClaimString(sessionClaims, 'full_name', 'fullName', 'name', 'username'),
    avatar: readClaimString(sessionClaims, 'image_url', 'picture', 'avatar_url'),
  }
}
export interface AuthenticatedConvexContext {
  userId: string
  orgId: string | null
  orgRole: string | null
  sessionClaims: Record<string, unknown> | null
  token: string
  convex: ConvexHttpClient
}

/**
 * Resolves a Convex-ready JWT from Clerk, matching `ConvexProviderWithClerk`:
 * uses the default session token when Clerk's native Convex integration is
 * active (`aud === 'convex'`), otherwise the legacy `convex` JWT template.
 * There is deliberately no silent fallback between the two sources: if the
 * expected token is unavailable this returns null so callers fail with an
 * explicit 401 instead of sending a non-Convex token to the backend and
 * masking a misconfiguration as generic auth failures.
 */
export async function resolveConvexToken(
  sessionClaims: Record<string, unknown> | null | undefined,
  getToken: (options?: { template?: string }) => Promise<string | null>
): Promise<string | null> {
  const aud = sessionClaims?.aud
  const hasNativeConvexAud = aud === 'convex' || (Array.isArray(aud) && aud.includes('convex'))

  const token = hasNativeConvexAud
    ? await getToken().catch(() => null)
    : await getToken({ template: 'convex' }).catch(() => null)

  if (!token) {
    console.error(
      `[resolveConvexToken] No Convex JWT available from Clerk (source: ${
        hasNativeConvexAud ? 'default session token' : '"convex" JWT template'
      }). Check the Clerk JWT template configuration.`
    )
  }

  return token
}

/**
 * Resolves the Clerk session (including optional active organization context)
 * and creates a per-request authenticated ConvexHttpClient.
 * Returns either the authenticated context or a ready-to-return 401/500 NextResponse.
 */
export async function getAuthenticatedConvex(): Promise<
  { ok: true; ctx: AuthenticatedConvexContext } | { ok: false; response: NextResponse }
> {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
  if (!convexUrl) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'NEXT_PUBLIC_CONVEX_URL is not configured' },
        { status: 500 }
      ),
    }
  }

  const { userId, orgId, orgRole, sessionClaims, getToken } = await auth()
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthenticated' }, { status: 401 }),
    }
  }

  const claims = extractClerkClaims(sessionClaims as Record<string, unknown> | null | undefined)
  const token = await resolveConvexToken(
    sessionClaims as Record<string, unknown> | null | undefined,
    getToken
  )

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthenticated' }, { status: 401 }),
    }
  }

  const convex = new ConvexHttpClient(convexUrl)
  convex.setAuth(token)

  return {
    ok: true,
    ctx: {
      userId,
      orgId: orgId ?? claims.orgId,
      orgRole: orgRole ?? claims.orgRole,
      sessionClaims: (sessionClaims as Record<string, unknown> | null | undefined) ?? null,
      token,
      convex,
    },
  }
}

/**
 * Creates a ConvexHttpClient optionally authenticated with the current Clerk session.
 * Useful for endpoints that support both authenticated users and public VIEW_ONLY access.
 */
export async function getOptionalConvex(): Promise<{
  userId: string | null
  orgId: string | null
  orgRole: string | null
  token: string | null
  convex: ConvexHttpClient
}> {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
  if (!convexUrl) {
    throw new Error('NEXT_PUBLIC_CONVEX_URL is not configured')
  }

  const { userId, orgId, orgRole, sessionClaims, getToken } = await auth()
  const claims = extractClerkClaims(sessionClaims as Record<string, unknown> | null | undefined)
  const token = userId
    ? await resolveConvexToken(
        sessionClaims as Record<string, unknown> | null | undefined,
        getToken
      )
    : null

  const convex = new ConvexHttpClient(convexUrl)
  if (token) {
    convex.setAuth(token)
  }

  return {
    userId: userId ?? null,
    orgId: orgId ?? claims.orgId,
    orgRole: orgRole ?? claims.orgRole,
    token,
    convex,
  }
}

/**
 * Safely parses a JSON request body, returning a 400 NextResponse on invalid JSON.
 */
export async function parseJsonBody<T = Record<string, unknown>>(
  req: Request
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await req.json()) as T
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Request body must be a JSON object' },
          { status: 400 }
        ),
      }
    }
    return { ok: true, data }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 }),
    }
  }
}

/**
 * Validates that a remote artifact URL is safe to fetch server-side (SSRF guard).
 * Allows data:text/markdown or data:application/json URIs and Vercel Blob HTTPS URLs.
 */
export function isAllowedArtifactUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith('data:text/markdown') || rawUrl.startsWith('data:application/json')) {
    return true
  }
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const hostname = parsed.hostname.toLowerCase()
    return (
      hostname === 'blob.vercel-storage.com' ||
      hostname.endsWith('.blob.vercel-storage.com') ||
      hostname.endsWith('.public.blob.vercel-storage.com')
    )
  } catch {
    return false
  }
}

type BlobAccessMode = 'private' | 'public'

let detectedBlobAccess: BlobAccessMode | null =
  process.env.BLOB_ACCESS === 'public'
    ? 'public'
    : process.env.BLOB_ACCESS === 'private'
      ? 'private'
      : null

/**
 * Uploads an artifact to Vercel Blob, supporting both private and public Blob stores.
 * Caches the detected store visibility mode after the first probe to avoid double round-trips.
 * Falls back to a self-contained data URI when BLOB_READ_WRITE_TOKEN is absent.
 */
export async function uploadArtifactToBlob(
  pathname: string,
  content: string,
  contentType: string
): Promise<{ blobUrl: string; fallback: boolean }> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      blobUrl: `data:${contentType},${encodeURIComponent(content)}`,
      fallback: true,
    }
  }

  const primaryAccess: BlobAccessMode = detectedBlobAccess ?? 'private'
  try {
    const blob = await putBlob(pathname, content, {
      access: primaryAccess,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
    })
    detectedBlobAccess = primaryAccess
    return { blobUrl: blob.url, fallback: false }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase()
    const alternateAccess: BlobAccessMode = primaryAccess === 'private' ? 'public' : 'private'
    if (msg.includes(alternateAccess) && msg.includes('access')) {
      const blob = await putBlob(pathname, content, {
        access: alternateAccess,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
      })
      detectedBlobAccess = alternateAccess
      return { blobUrl: blob.url, fallback: false }
    }
    throw err
  }
}

/**
 * Safely reads text content from a verified data URI or allowed Vercel Blob HTTPS URL.
 * Supports both private and public Vercel Blob stores.
 */
export async function readVerifiedArtifact(
  artifactUrl: string
): Promise<{ ok: true; content: string } | { ok: false; status: number; error: string }> {
  if (!isAllowedArtifactUrl(artifactUrl)) {
    return { ok: false, status: 400, error: 'Unsupported or untrusted artifact URL' }
  }

  if (artifactUrl.startsWith('data:')) {
    const commaIndex = artifactUrl.indexOf(',')
    if (commaIndex === -1) {
      return { ok: false, status: 400, error: 'Malformed data URI' }
    }
    return { ok: true, content: decodeURIComponent(artifactUrl.slice(commaIndex + 1)) }
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const primaryAccess: BlobAccessMode =
      detectedBlobAccess ??
      (artifactUrl.includes('.public.blob.vercel-storage.com') ? 'public' : 'private')
    try {
      const blobResult = await getBlob(artifactUrl, {
        access: primaryAccess,
        useCache: false,
      })
      if (!blobResult || blobResult.statusCode !== 200 || !blobResult.stream) {
        return { ok: false, status: 404, error: 'Artifact not found in Blob storage' }
      }
      detectedBlobAccess = primaryAccess
      const content = await new Response(blobResult.stream).text()
      return { ok: true, content }
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase()
      const alternateAccess: BlobAccessMode = primaryAccess === 'public' ? 'private' : 'public'
      // Retry opposite access level if store visibility differs from cached/URL heuristic
      if (msg.includes('access') || msg.includes('private') || msg.includes('public')) {
        const retryResult = await getBlob(artifactUrl, {
          access: alternateAccess,
          useCache: false,
        })
        if (retryResult && retryResult.statusCode === 200 && retryResult.stream) {
          detectedBlobAccess = alternateAccess
          return { ok: true, content: await new Response(retryResult.stream).text() }
        }
      }
      throw err
    }
  }

  const response = await fetch(artifactUrl)
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: `Failed to fetch artifact content: ${response.statusText}`,
    }
  }

  return { ok: true, content: await response.text() }
}

/**
 * Maps ConvexError and application errors to predictable HTTP status codes.
 * Messages matching known application-level error classes are passed through;
 * anything unrecognized (e.g. raw upstream AI-provider errors) is logged in
 * full server-side only and reduced to the generic fallback message so
 * internal details never reach the client.
 */
export function handleApiError(
  error: unknown,
  fallbackMessage = 'Internal server error'
): NextResponse {
  console.error('[handleApiError]', error)

  const message = error instanceof Error ? error.message : ''
  const lower = message.toLowerCase()

  if (lower.includes('unauthenticated')) {
    return NextResponse.json({ error: message }, { status: 401 })
  }
  if (
    lower.includes('unauthorized') ||
    lower.includes('only the project owner') ||
    lower.includes('do not have permission') ||
    lower.includes('do not have edit permission')
  ) {
    return NextResponse.json({ error: message }, { status: 403 })
  }
  if (lower.includes('not found')) {
    return NextResponse.json({ error: message }, { status: 404 })
  }
  if (lower.includes('already invited') || lower.includes('already exists')) {
    return NextResponse.json({ error: message }, { status: 409 })
  }
  if (
    lower.includes('invalid') ||
    lower.includes('required') ||
    lower.includes('cannot be empty') ||
    lower.includes('cannot invite') ||
    lower.includes('must contain') ||
    lower.includes('validator error') ||
    lower.includes('argumentvalidationerror') ||
    lower.includes('expected id') ||
    lower.includes('unable to validate id')
  ) {
    return NextResponse.json({ error: message }, { status: 400 })
  }

  // Unknown or unclassified error: never echo upstream/internal messages.
  reportError(error, { source: 'api_route', status: 500 })
  return NextResponse.json({ error: fallbackMessage }, { status: 500 })
}
