import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import { mutation, query } from './_generated/server'
import { extractOrgContext, isValidEmail, normalizeEmail, requireIdentity } from './lib/access'

const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000

const orgRoleValidator = v.union(v.literal('org:admin'), v.literal('org:member'))

function requireOrgAdminContext(
  identity: Awaited<ReturnType<typeof requireIdentity>>,
  orgId: string
): void {
  const orgCtx = extractOrgContext(identity)
  if (!orgCtx.orgId || orgCtx.orgId !== orgId || !orgCtx.isOrgAdmin) {
    throw new ConvexError('Only an organization admin can manage organization invites')
  }
}

export const listForOrg = query({
  args: { orgId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const orgCtx = extractOrgContext(identity)
    if (!orgCtx.orgId || orgCtx.orgId !== args.orgId || !orgCtx.isOrgAdmin) {
      return []
    }

    const pending = await ctx.db
      .query('orgInvites')
      .withIndex('by_orgId_and_status', (q) => q.eq('orgId', args.orgId).eq('status', 'pending'))
      .order('desc')
      .take(50)

    return pending.map((inv) => ({
      _id: inv._id,
      orgId: inv.orgId,
      orgName: inv.orgName,
      email: inv.email,
      role: inv.role,
      token: inv.token,
      invitedByName: inv.invitedByName,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
    }))
  },
})

export const listMinePending = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return []

    const recipientUserId = identity.subject
    const recipientEmail = identity.email ? normalizeEmail(identity.email) : undefined

    const byUserId = recipientUserId
      ? await ctx.db
          .query('orgInvites')
          .withIndex('by_recipientUserId_and_status', (q) =>
            q.eq('recipientUserId', recipientUserId).eq('status', 'pending')
          )
          .order('desc')
          .take(25)
      : []

    const byEmail = recipientEmail
      ? await ctx.db
          .query('orgInvites')
          .withIndex('by_email_and_status', (q) =>
            q.eq('email', recipientEmail).eq('status', 'pending')
          )
          .order('desc')
          .take(25)
      : []

    const merged = new Map<string, Doc<'orgInvites'>>()
    for (const inv of [...byUserId, ...byEmail]) {
      merged.set(inv._id, inv)
    }

    return Array.from(merged.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((inv) => ({
        _id: inv._id,
        orgId: inv.orgId,
        orgName: inv.orgName,
        email: inv.email,
        role: inv.role,
        token: inv.token,
        invitedByName: inv.invitedByName,
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
      }))
  },
})

export const getByToken = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const token = args.token.trim()
    if (!token) return null

    const invite = await ctx.db
      .query('orgInvites')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()

    if (!invite) return null

    return {
      _id: invite._id,
      orgId: invite.orgId,
      orgName: invite.orgName,
      email: invite.email,
      role: invite.role,
      status: invite.status,
      invitedByName: invite.invitedByName,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
    }
  },
})

export const createInvite = mutation({
  args: {
    orgId: v.string(),
    orgName: v.string(),
    email: v.string(),
    role: orgRoleValidator,
    token: v.string(),
    recipientUserId: v.optional(v.string()),
    invitedByName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    requireOrgAdminContext(identity, args.orgId)

    if (!isValidEmail(args.email)) {
      throw new ConvexError('Invalid email address')
    }

    const email = normalizeEmail(args.email)
    const token = args.token.trim()
    if (token.length < 16) {
      throw new ConvexError('Invalid invite token')
    }

    const now = Date.now()
    const expiresAt = now + INVITE_TTL_MS
    const recipientUserId = args.recipientUserId?.trim() || undefined
    const invitedByName = args.invitedByName?.trim() || identity.name || undefined

    // Revoke or refresh any prior pending invites for the same org + email
    const existing = await ctx.db
      .query('orgInvites')
      .withIndex('by_orgId_and_email', (q) => q.eq('orgId', args.orgId).eq('email', email))
      .take(10)

    let inviteId = existing.find((inv) => inv.status === 'pending')?._id
    if (inviteId) {
      await ctx.db.patch(inviteId, {
        orgName: args.orgName,
        role: args.role,
        token,
        invitedByUserId: identity.subject,
        ...(invitedByName ? { invitedByName } : {}),
        ...(recipientUserId ? { recipientUserId } : {}),
        createdAt: now,
        expiresAt,
      })
    } else {
      inviteId = await ctx.db.insert('orgInvites', {
        orgId: args.orgId,
        orgName: args.orgName,
        email,
        role: args.role,
        token,
        status: 'pending',
        invitedByUserId: identity.subject,
        ...(invitedByName ? { invitedByName } : {}),
        ...(recipientUserId ? { recipientUserId } : {}),
        createdAt: now,
        expiresAt,
      })
    }

    const roleLabel = args.role === 'org:admin' ? 'Admin' : 'Member'
    await ctx.db.insert('notifications', {
      recipientEmail: email,
      ...(recipientUserId ? { recipientUserId } : {}),
      type: 'organization_invited',
      title: `Invitation to ${args.orgName}`,
      message: invitedByName
        ? `${invitedByName} invited you to join ${args.orgName} as ${roleLabel}.`
        : `You were invited to join ${args.orgName} as ${roleLabel}.`,
      orgId: args.orgId,
      orgName: args.orgName,
      ...(invitedByName ? { inviterName: invitedByName } : {}),
      createdAt: now,
    })

    return { inviteId, token, expiresAt }
  },
})

export const revokeInvite = mutation({
  args: { inviteId: v.id('orgInvites') },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const invite = await ctx.db.get(args.inviteId)
    if (!invite) {
      throw new ConvexError('Invitation not found')
    }
    requireOrgAdminContext(identity, invite.orgId)

    if (invite.status === 'pending') {
      await ctx.db.patch(invite._id, { status: 'revoked' })
    }
    return true
  },
})

export const markAccepted = mutation({
  args: {
    inviteId: v.optional(v.id('orgInvites')),
    token: v.optional(v.string()),
    orgId: v.optional(v.string()),
    internalSecret: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const configuredSecret = process.env.CONVEX_INTERNAL_SECRET
    const hasInternalSecret = Boolean(configuredSecret && args.internalSecret === configuredSecret)
    const callerEmail = identity.email ? normalizeEmail(identity.email) : undefined

    let targetInvite: Doc<'orgInvites'> | null = null
    if (args.inviteId) {
      targetInvite = await ctx.db.get(args.inviteId)
    } else if (args.token) {
      targetInvite = await ctx.db
        .query('orgInvites')
        .withIndex('by_token', (q) => q.eq('token', args.token!.trim()))
        .unique()
    } else if (args.orgId) {
      if (identity.subject) {
        const byUser = await ctx.db
          .query('orgInvites')
          .withIndex('by_recipientUserId_and_status', (q) =>
            q.eq('recipientUserId', identity.subject).eq('status', 'pending')
          )
          .take(25)
        targetInvite = byUser.find((inv) => inv.orgId === args.orgId) ?? null
      }
      if (!targetInvite && callerEmail) {
        const byEmail = await ctx.db
          .query('orgInvites')
          .withIndex('by_email_and_status', (q) =>
            q.eq('email', callerEmail).eq('status', 'pending')
          )
          .take(25)
        targetInvite = byEmail.find((inv) => inv.orgId === args.orgId) ?? null
      }
    }

    if (!targetInvite) {
      return { accepted: false }
    }

    const isRecipient =
      hasInternalSecret ||
      (targetInvite.recipientUserId && targetInvite.recipientUserId === identity.subject) ||
      (callerEmail && targetInvite.email === callerEmail)

    if (!isRecipient) {
      throw new ConvexError('Unauthorized to accept this organization invitation')
    }

    if (targetInvite.status === 'pending') {
      await ctx.db.patch(targetInvite._id, {
        status: 'accepted',
        acceptedByUserId: identity.subject,
        ...(targetInvite.recipientUserId ? {} : { recipientUserId: identity.subject }),
      })
    }

    // Mark matching unread org invite notifications as read for this user
    const now = Date.now()
    const notifCandidates = await ctx.db
      .query('notifications')
      .withIndex('by_recipientEmail_and_createdAt', (q) =>
        q.eq('recipientEmail', targetInvite.email)
      )
      .order('desc')
      .take(25)

    for (const notif of notifCandidates) {
      if (
        notif.type === 'organization_invited' &&
        notif.orgId === targetInvite.orgId &&
        !notif.readAt
      ) {
        await ctx.db.patch(notif._id, { readAt: now })
      }
    }

    return { accepted: true, orgId: targetInvite.orgId, orgName: targetInvite.orgName }
  },
})
