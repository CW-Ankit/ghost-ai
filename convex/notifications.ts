import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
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

    return {
      notifications,
      unreadCount: notifications.reduce((count, item) => count + (item.readAt ? 0 : 1), 0),
    }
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

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx)
    if (!identity.email) throw new ConvexError('An email address is required')

    const notifications = await ctx.db
      .query('notifications')
      .withIndex('by_recipientEmail_and_createdAt', (q) =>
        q.eq('recipientEmail', normalizeEmail(identity.email!))
      )
      .order('desc')
      .take(500)
    const readAt = Date.now()
    for (const notification of notifications) {
      if (!notification.readAt) await ctx.db.patch(notification._id, { readAt })
    }
  },
})
