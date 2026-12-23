import { clerkClient, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import { extractClerkOrgContext, isValidEmail, normalizeEmail } from '@/convex/lib/claims'
import {
  extractClerkClaims,
  getAuthenticatedConvex,
  handleApiError,
  parseJsonBody,
} from '@/lib/server/api-auth'
import { buildOrgInviteEmail, sendEmail } from '@/lib/server/email'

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

  const targetOrgId =
    typeof orgId === 'string' && orgId.trim() ? orgId.trim() : authResult.ctx.orgId
  if (!targetOrgId) {
    return NextResponse.json({ error: 'An active organization is required' }, { status: 400 })
  }

  const normalizedRole: 'org:admin' | 'org:member' =
    role === 'org:admin' || role === 'admin' ? 'org:admin' : 'org:member'

  try {
    const sessionClaims = authResult.ctx.sessionClaims
    const orgCtx = extractClerkOrgContext(sessionClaims)
    const isAdmin =
      (orgCtx.orgId === targetOrgId && orgCtx.isOrgAdmin) ||
      (authResult.ctx.orgId === targetOrgId &&
        (authResult.ctx.orgRole === 'org:admin' || authResult.ctx.orgRole === 'admin'))

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Only an organization admin can invite members' },
        { status: 403 }
      )
    }

    const claims = extractClerkClaims(sessionClaims)
    let invitedByName = claims.displayName ?? undefined

    const normalizedEmail = normalizeEmail(email)
    const client = await clerkClient()
    const [user, matchedUsers, org] = await Promise.all([
      invitedByName ? Promise.resolve(null) : currentUser().catch(() => null),
      client.users.getUserList({ emailAddress: [normalizedEmail], limit: 1 }).catch(() => null),
      client.organizations.getOrganization({ organizationId: targetOrgId }).catch(() => null),
    ])
    if (!invitedByName && user) {
      invitedByName =
        [user.firstName, user.lastName].filter(Boolean).join(' ') ||
        user.username ||
        undefined
    }

    const recipientUserId = matchedUsers?.data?.[0]?.id
    if (recipientUserId) {
      const existingMemberships = await client.organizations
        .getOrganizationMembershipList({
          organizationId: targetOrgId,
          userId: [recipientUserId],
          limit: 1,
        })
        .catch(() => null)

      if ((existingMemberships?.data?.length ?? 0) > 0) {
        return NextResponse.json(
          { error: 'This user is already a member of the organization' },
          { status: 409 }
        )
      }
    }

    const orgName = org?.name || 'Organization'
    const token = crypto.randomUUID()

    const created = await authResult.ctx.convex.mutation(api.orgInvites.createInvite, {
      orgId: targetOrgId,
      orgName,
      email: normalizedEmail,
      role: normalizedRole,
      token,
      ...(recipientUserId ? { recipientUserId } : {}),
      ...(invitedByName ? { invitedByName } : {}),
    })

    const origin = new URL(request.url).origin
    const inviteUrl = `${origin}/invite/${created.token}`
    const emailPayload = buildOrgInviteEmail({
      orgName,
      inviterName: invitedByName,
      role: normalizedRole,
      inviteUrl,
    })
    const emailResult = await sendEmail({
      to: normalizedEmail,
      ...emailPayload,
    })

    return NextResponse.json(
      {
        inviteId: created.inviteId,
        token: created.token,
        inviteUrl,
        expiresAt: created.expiresAt,
        recipientFound: Boolean(recipientUserId),
        emailSent: emailResult.sent,
      },
      { status: 201 }
    )
  } catch (error) {
    return handleApiError(error, 'Failed to create organization invitation')
  }
}
