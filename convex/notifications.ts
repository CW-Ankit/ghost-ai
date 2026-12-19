import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import { internalMutation, internalQuery, mutation, query } from './_generated/server'
import type { QueryCtx, MutationCtx } from './_generated/server'
import { extractOrgContext, isValidEmail, normalizeEmail, requireIdentity } from './lib/access'

async function countUnreadNotifications(
  ctx: QueryCtx,
  recipientUserId?: string,
  recipientEmail?: string
): Promise<number> {
  // Query composite `readAt === undefined` index ranges so read history is never scanned.
  const unreadIds = new Set<string>()

  const scanByUser = async () => {
    if (!recipientUserId) return
    for await (const notification of ctx.db
      .query('notifications')
      .withIndex('by_recipientUserId_and_readAt', (q) =>
        q.eq('recipientUserId', recipientUserId).eq('readAt', undefined)
      )) {
      unreadIds.add(notification._id)
    }
  }

  const scanByEmail = async () => {
    if (!recipientEmail) return
    for await (const notification of ctx.db
      .query('notifications')
      .withIndex('by_recipientEmail_and_readAt', (q) =>
        q.eq('recipientEmail', recipientEmail).eq('readAt', undefined)
      )) {
      unreadIds.add(notification._id)
    }
  }

  await Promise.all([scanByUser(), scanByEmail()])
  return unreadIds.size
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return { notifications: [], unreadCount: 0 }

    const recipientUserId = identity.subject
    const recipientEmail = identity.email ? normalizeEmail(identity.email) : undefined

    const [byUserId, byEmail, unreadCount] = await Promise.all([
      recipientUserId
        ? ctx.db
            .query('notifications')
            .withIndex('by_recipientUserId_and_createdAt', (q) =>
              q.eq('recipientUserId', recipientUserId)
            )
            .order('desc')
            .take(100)
        : Promise.resolve([]),
      recipientEmail
        ? ctx.db
            .query('notifications')
            .withIndex('by_recipientEmail_and_createdAt', (q) =>
              q.eq('recipientEmail', recipientEmail)
            )
            .order('desc')
            .take(100)
        : Promise.resolve([]),
      countUnreadNotifications(ctx, recipientUserId, recipientEmail),
    ])

    const merged = new Map<string, Doc<'notifications'>>()
    for (const item of [...byUserId, ...byEmail]) {
      merged.set(item._id, item)
    }

    const notifications = Array.from(merged.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 100)

    return { notifications, unreadCount }
  },
})

export const countUnread = internalQuery({
  args: {
    recipientEmail: v.optional(v.string()),
    recipientUserId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await countUnreadNotifications(ctx, args.recipientUserId, args.recipientEmail)
  },
})

function isRecipientNotification(
  notification: Doc<'notifications'>,
  recipientUserId: string,
  recipientEmail?: string
): boolean {
  if (notification.recipientUserId && notification.recipientUserId === recipientUserId) {
    return true
  }
  if (recipientEmail && notification.recipientEmail === recipientEmail) {
    return true
  }
  return false
}

export const markRead = mutation({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const recipientEmail = identity.email ? normalizeEmail(identity.email) : undefined

    const notification = await ctx.db.get(args.notificationId)
    if (!notification || !isRecipientNotification(notification, identity.subject, recipientEmail)) {
      throw new ConvexError('Notification not found')
    }
    if (!notification.readAt) await ctx.db.patch(notification._id, { readAt: Date.now() })
  },
})

const MARK_ALL_READ_PAGE_SIZE = 500

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx)
    const recipientEmail = identity.email ? normalizeEmail(identity.email) : undefined

    if (identity.subject) {
      await markAllReadByUserFromCursor(ctx, identity.subject, null)
    }
    if (recipientEmail) {
      await markAllReadFromCursor(ctx, recipientEmail, null)
    }
  },
})

/**
 * Marks one page of a recipient's email-matched notifications as read and schedules
 * itself to continue until the history is exhausted.
 */
export const markAllReadPage = internalMutation({
  args: {
    recipientEmail: v.string(),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    await markAllReadFromCursor(ctx, args.recipientEmail, args.cursor)
  },
})

export const markAllReadByUserPage = internalMutation({
  args: {
    recipientUserId: v.string(),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    await markAllReadByUserFromCursor(ctx, args.recipientUserId, args.cursor)
  },
})

async function markAllReadFromCursor(
  ctx: MutationCtx,
  recipientEmail: string,
  cursor: string | null
): Promise<void> {
  const page = await ctx.db
    .query('notifications')
    .withIndex('by_recipientEmail_and_createdAt', (q) => q.eq('recipientEmail', recipientEmail))
    .order('desc')
    .paginate({ numItems: MARK_ALL_READ_PAGE_SIZE, cursor })

  const readAt = Date.now()
  for (const notification of page.page) {
    if (!notification.readAt) await ctx.db.patch(notification._id, { readAt })
  }

  if (!page.isDone) {
    await ctx.scheduler.runAfter(0, internal.notifications.markAllReadPage, {
      recipientEmail,
      cursor: page.continueCursor,
    })
  }
}

async function markAllReadByUserFromCursor(
  ctx: MutationCtx,
  recipientUserId: string,
  cursor: string | null
): Promise<void> {
  const page = await ctx.db
    .query('notifications')
    .withIndex('by_recipientUserId_and_createdAt', (q) =>
      q.eq('recipientUserId', recipientUserId)
    )
    .order('desc')
    .paginate({ numItems: MARK_ALL_READ_PAGE_SIZE, cursor })

  const readAt = Date.now()
  for (const notification of page.page) {
    if (!notification.readAt) await ctx.db.patch(notification._id, { readAt })
  }

  if (!page.isDone) {
    await ctx.scheduler.runAfter(0, internal.notifications.markAllReadByUserPage, {
      recipientUserId,
      cursor: page.continueCursor,
    })
  }
}

/**
 * Records an in-app notification when an organization admin invites a teammate.
 * Requires the caller to be an authenticated `org:admin` of `args.orgId`.
 */
export const notifyOrgInvite = mutation({
  args: {
    email: v.string(),
    orgId: v.string(),
    orgName: v.string(),
    recipientUserId: v.optional(v.string()),
    inviterName: v.optional(v.string()),
    role: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const orgCtx = extractOrgContext(identity)
    if (!orgCtx.orgId || orgCtx.orgId !== args.orgId || !orgCtx.isOrgAdmin) {
      throw new ConvexError('Only an organization admin can send organization invite notifications')
    }
    if (!isValidEmail(args.email)) {
      throw new ConvexError('Invalid email address')
    }

    const recipientEmail = normalizeEmail(args.email)
    const recipientUserId = args.recipientUserId?.trim() || undefined
    const inviterName = args.inviterName?.trim() || identity.name || undefined
    const roleLabel = args.role === 'org:admin' ? 'Admin' : 'Member'

    await ctx.db.insert('notifications', {
      recipientEmail,
      ...(recipientUserId ? { recipientUserId } : {}),
      type: 'organization_invited',
      title: `Invitation to ${args.orgName}`,
      message: inviterName
        ? `${inviterName} invited you to join ${args.orgName} as ${roleLabel}.`
        : `You were invited to join ${args.orgName} as ${roleLabel}.`,
      orgId: args.orgId,
      orgName: args.orgName,
      ...(inviterName ? { inviterName } : {}),
      createdAt: Date.now(),
    })

    return true
  },
})

/**
 * Binds the caller's Clerk user ID onto pending email-addressed notifications
 * and collaborator records using server-verified email addresses from Clerk.
 * Requires `CONVEX_INTERNAL_SECRET` when configured on the deployment.
 */
export const syncRecipientIdentity = mutation({
  args: {
    emails: v.array(v.string()),
    internalSecret: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const configuredSecret = process.env.CONVEX_INTERNAL_SECRET
    if (!configuredSecret || args.internalSecret !== configuredSecret) {
      throw new ConvexError('Unauthorized identity sync')
    }

    const userId = identity.subject
    const uniqueEmails = Array.from(
      new Set(args.emails.map((e) => normalizeEmail(e)).filter((e) => isValidEmail(e)))
    ).slice(0, 10)

    let synced = 0
    for (const email of uniqueEmails) {
      const notifications = await ctx.db
        .query('notifications')
        .withIndex('by_recipientEmail_and_createdAt', (q) => q.eq('recipientEmail', email))
        .order('desc')
        .take(50)

      for (const notif of notifications) {
        if (!notif.recipientUserId) {
          await ctx.db.patch(notif._id, { recipientUserId: userId })
          synced += 1
        }
      }

      const collabs = await ctx.db
        .query('projectCollaborators')
        .withIndex('by_email', (q) => q.eq('email', email))
        .take(50)

      for (const collab of collabs) {
        if (!collab.userId) {
          await ctx.db.patch(collab._id, { userId })
          synced += 1
        }
      }

      const orgInvites = await ctx.db
        .query('orgInvites')
        .withIndex('by_email_and_status', (q) => q.eq('email', email).eq('status', 'pending'))
        .take(50)

      for (const invite of orgInvites) {
        if (!invite.recipientUserId) {
          await ctx.db.patch(invite._id, { recipientUserId: userId })
          synced += 1
        }
      }
    }

    return { synced }
  },
})
