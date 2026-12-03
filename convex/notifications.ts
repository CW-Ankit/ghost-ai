import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, internalQuery, mutation, query } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { normalizeEmail, requireIdentity } from './lib/access'

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity?.email) return { notifications: [], unreadCount: 0 }

    const recipientEmail = normalizeEmail(identity.email)
    const notifications = await ctx.db
      .query('notifications')
      .withIndex('by_recipientEmail_and_createdAt', (q) => q.eq('recipientEmail', recipientEmail))
      .order('desc')
      .take(100)

    // The badge must reflect the recipient's full history, not just the newest
    // page shown in the panel, so unread is counted in a dedicated query.
    const unreadCount: number = await ctx.runQuery(internal.notifications.countUnread, {
      recipientEmail,
    })

    return { notifications, unreadCount }
  },
})

export const countUnread = internalQuery({
  args: { recipientEmail: v.string() },
  handler: async (ctx, args) => {
    let unread = 0
    for await (const notification of ctx.db
      .query('notifications')
      .withIndex('by_recipientEmail_and_createdAt', (q) =>
        q.eq('recipientEmail', args.recipientEmail)
      )) {
      if (!notification.readAt) unread += 1
    }
    return unread
  },
})

export const markRead = mutation({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    if (!identity.email) throw new ConvexError('An email address is required')

    const notification = await ctx.db.get(args.notificationId)
    if (!notification || notification.recipientEmail !== normalizeEmail(identity.email)) {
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
    if (!identity.email) throw new ConvexError('An email address is required')

    await markAllReadFromCursor(ctx, normalizeEmail(identity.email), null)
  },
})

/**
 * Marks one page of a recipient's notifications as read and schedules itself
 * to continue until the history is exhausted, so every invocation stays within
 * per-transaction document limits regardless of notification volume.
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
