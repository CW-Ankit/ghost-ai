import { v } from 'convex/values'
import { mutation } from './_generated/server'
import { resolveProjectAccess } from './lib/access'

export const setPresence = mutation({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      // Public read-only viewers do not record authenticated presence rows
      return null
    }

    const project = await ctx.db.get(args.projectId)
    if (!project) {
      return null
    }

    const access = await resolveProjectAccess(ctx, project, identity)
    if (!access) {
      return null
    }

    const userId = identity.tokenIdentifier
    const existing = await ctx.db
      .query('presence')
      .withIndex('by_projectId_and_userId', (q) =>
        q.eq('projectId', args.projectId).eq('userId', userId)
      )
      .unique()

    const now = Date.now()
    if (existing) {
      await ctx.db.patch(existing._id, { lastActive: now })
    } else {
      await ctx.db.insert('presence', {
        userId,
        projectId: args.projectId,
        lastActive: now,
      })
    }

    return true
  },
})

export const clearPresence = mutation({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null

    const userId = identity.tokenIdentifier
    const existing = await ctx.db
      .query('presence')
      .withIndex('by_projectId_and_userId', (q) =>
        q.eq('projectId', args.projectId).eq('userId', userId)
      )
      .unique()

    if (existing) {
      await ctx.db.delete(existing._id)
    }

    return true
  },
})
