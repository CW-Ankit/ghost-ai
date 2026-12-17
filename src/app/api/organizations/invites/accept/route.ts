import { clerkClient } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { getAuthenticatedConvex, handleApiError, parseJsonBody } from '@/lib/server/api-auth'

function isAlreadyMemberError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('already a member') || msg.includes('already exists')) return true
  const errors = (err as { errors?: Array<{ code?: string; message?: string }> }).errors
  return Boolean(
    errors?.some(
      (e) =>
        e.code === 'already_a_member_in_organization' ||
        e.message?.toLowerCase().includes('already a member')
    )
  )
}

export async function POST(request: Request) {
  const authResult = await getAuthenticatedConvex()
  if (!authResult.ok) return authResult.response

  const bodyResult = await parseJsonBody<{
    token?: unknown
    inviteId?: unknown
    orgId?: unknown
  }>(request)
  if (!bodyResult.ok) return bodyResult.response

  const token = typeof bodyResult.data.token === 'string' ? bodyResult.data.token.trim() : ''
  const inviteId =
    typeof bodyResult.data.inviteId === 'string' ? bodyResult.data.inviteId.trim() : ''
  const orgId = typeof bodyResult.data.orgId === 'string' ? bodyResult.data.orgId.trim() : ''

  if (!token && !inviteId && !orgId) {
    return NextResponse.json(
      { error: 'An invitation token, inviteId, or orgId is required' },
      { status: 400 }
    )
  }

  try {
    let invite: {
      _id: Id<'orgInvites'>
      orgId: string
      orgName: string
      role: 'org:admin' | 'org:member'
      status?: 'pending' | 'accepted' | 'revoked'
      expiresAt: number
    } | null = null

    if (token) {
      invite = await authResult.ctx.convex.query(api.orgInvites.getByToken, { token })
    } else {
      const pending = await authResult.ctx.convex.query(api.orgInvites.listMinePending, {})
      invite =
        (inviteId ? pending.find((item) => item._id === inviteId) : undefined) ??
        (orgId ? pending.find((item) => item.orgId === orgId) : undefined) ??
        null
    }

    if (!invite) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
    }

    if (invite.status && invite.status !== 'pending') {
      return NextResponse.json(
        { error: `This invitation has already been ${invite.status}` },
        { status: 409 }
      )
    }

    if (invite.expiresAt <= Date.now()) {
      return NextResponse.json({ error: 'This invitation has expired' }, { status: 410 })
    }

    const client = await clerkClient()
    try {
      await client.organizations.createOrganizationMembership({
        organizationId: invite.orgId,
        userId: authResult.ctx.userId,
        role: invite.role,
      })
    } catch (err) {
      if (!isAlreadyMemberError(err)) {
        throw err
      }
    }

    await authResult.ctx.convex.mutation(api.orgInvites.markAccepted, {
      inviteId: invite._id,
      ...(process.env.CONVEX_INTERNAL_SECRET
        ? { internalSecret: process.env.CONVEX_INTERNAL_SECRET }
        : {}),
    })

    return NextResponse.json({
      success: true,
      orgId: invite.orgId,
      orgName: invite.orgName,
    })
  } catch (error) {
    return handleApiError(error, 'Failed to accept organization invitation')
  }
}
