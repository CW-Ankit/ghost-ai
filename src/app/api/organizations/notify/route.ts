import { auth, clerkClient, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import { isValidEmail, normalizeEmail } from '@/convex/lib/claims'
import {
  extractClerkClaims,
  getAuthenticatedConvex,
  handleApiError,
  parseJsonBody,
} from '@/lib/server/api-auth'

export async function POST(request: Request) {
  const authResult = await getAuthenticatedConvex()
  if (!authResult.ok) return authResult.response

  const bodyResult = await parseJsonBody<{
    email?: unknown
    orgId?: unknown
    role?: unknown
  }>(request)
  if (!bodyResult.ok) return bodyResult.response

  const { email, orgId, role } = bodyResult.data
  if (typeof email !== 'string' || !isValidEmail(email)) {
    return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 })
  }

  const targetOrgId = typeof orgId === 'string' && orgId.trim() ? orgId.trim() : authResult.ctx.orgId
  if (!targetOrgId) {
    return NextResponse.json({ error: 'An active organization is required' }, { status: 400 })
  }

  try {
    const { sessionClaims } = await auth()
    const claims = extractClerkClaims(sessionClaims as Record<string, unknown> | null | undefined)
    let inviterName = claims.displayName ?? undefined
    if (!inviterName) {
      const user = await currentUser().catch(() => null)
      if (user) {
        inviterName =
          [user.firstName, user.lastName].filter(Boolean).join(' ') ||
          user.username ||
          undefined
      }
    }

    const normalizedEmail = normalizeEmail(email)
    const client = await clerkClient()
    const [matchedUsers, org] = await Promise.all([
      client.users.getUserList({ emailAddress: [normalizedEmail], limit: 1 }).catch(() => null),
      client.organizations.getOrganization({ organizationId: targetOrgId }).catch(() => null),
    ])

    const recipientUserId = matchedUsers?.data?.[0]?.id
    const orgName = org?.name || 'Organization'

    await authResult.ctx.convex.mutation(api.notifications.notifyOrgInvite, {
      email: normalizedEmail,
      orgId: targetOrgId,
      orgName,
      ...(recipientUserId ? { recipientUserId } : {}),
      ...(inviterName ? { inviterName } : {}),
      ...(typeof role === 'string' ? { role } : {}),
    })

    return NextResponse.json({ success: true }, { status: 201 })
  } catch (error) {
    return handleApiError(error, 'Failed to send organization invite notification')
  }
}
