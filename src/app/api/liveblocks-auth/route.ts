import { auth, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { resolveConvexToken } from '@/lib/server/api-auth'
import { getLiveblocksClient, getCursorColor } from '@/lib/server/liveblocks'
import { checkProjectAccess } from '@/lib/server/project-access'

function readClaim(
  claims: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const value = claims?.[key]
    if (typeof value === 'string' && value) return value
  }
  return undefined
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const url = new URL(req.url)
    const roomId =
      body.room || body.roomId || url.searchParams.get('room') || url.searchParams.get('roomId')

    if (!roomId) {
      return NextResponse.json({ error: 'Room ID is required' }, { status: 400 })
    }

    // 1. Resolve Clerk session synchronously from request token claims
    const authSession = await auth()
    const userId = authSession.userId
    const claims = authSession.sessionClaims as Record<string, unknown> | null | undefined
    const email = readClaim(claims, 'email')
    const orgId = readClaim(claims, 'org_id', 'orgId')

    const token = userId
      ? await resolveConvexToken(
          authSession.sessionClaims as Record<string, unknown> | null | undefined,
          authSession.getToken
        )
      : null

    // 2. Verify project access & permission
    const project = await checkProjectAccess(roomId, {
      userId,
      token,
      email,
      orgId,
    })
    if (!project) {
      // 404, not 403: room existence is not revealed to callers without access
      return NextResponse.json({ error: 'Project not found or unauthorized' }, { status: 404 })
    }

    const isReadOnly = Boolean(project.isReadOnly)
    if (!userId && !isReadOnly) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })
    }

    // 3. Extract user metadata without blocking on remote user API
    let displayName = isReadOnly ? 'Guest Viewer' : 'Collaborator'
    let avatar = ''
    const effectiveUserId = userId || `guest-${Math.random().toString(36).slice(2, 9)}`
    const cursorColor = userId ? getCursorColor(userId) : '#00c8d4'

    if (userId) {
      const claimName = readClaim(claims, 'full_name', 'fullName', 'name', 'username')

      if (claimName) {
        displayName = claimName
      } else {
        const emailLocalPart = readClaim(claims, 'email')?.split('@')[0]
        displayName = emailLocalPart || `User ${userId.slice(-4)}`
      }
      avatar = readClaim(claims, 'image_url', 'picture', 'avatar_url') ?? ''

      // If display name or avatar are missing, perform a fast attempt at currentUser with 1200ms timeout
      if (!claimName || !avatar) {
        try {
          const user = await Promise.race([
            currentUser(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
          ])
          if (user) {
            displayName = user.fullName || user.username || displayName
            avatar = user.imageUrl || avatar
          }
        } catch {
          // Graceful fallback to decoded claims
        }
      }
    }

    // 4. Prepare Liveblocks session with user metadata and permissions
    const client = getLiveblocksClient()
    const session = client.prepareSession(effectiveUserId, {
      userInfo: {
        displayName,
        avatar,
        cursorColor,
      },
    })

    // Grant read-only or full access based on permission
    if (isReadOnly) {
      session.allow(roomId, session.READ_ACCESS)
    } else {
      session.allow(roomId, session.FULL_ACCESS)
    }

    // 5. Authorize the session to get the access token
    const { status, body: authBody } = await session.authorize()

    return new Response(authBody, { status })
  } catch (error) {
    console.error('Liveblocks auth error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
