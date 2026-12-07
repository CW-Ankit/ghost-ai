import { v, ConvexError } from 'convex/values'
import { query, mutation } from './_generated/server'
import { requireProjectOwner, resolveReadableProject } from './lib/access'

export const listByProject = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId)
    if (!resolved) {
      return []
    }

    return await ctx.db
      .query('specs')
      .withIndex('by_projectId', (q) => q.eq('projectId', args.projectId))
      .order('desc')
      .take(100)
  },
})

export const getById = query({
  args: { specId: v.id('specs') },
  handler: async (ctx, args) => {
    const spec = await ctx.db.get(args.specId)
    if (!spec) {
      return null
    }

    const resolved = await resolveReadableProject(ctx, spec.projectId)
    return resolved ? spec : null
  },
})

export const remove = mutation({
  args: { specId: v.id('specs') },
  handler: async (ctx, args) => {
    const spec = await ctx.db.get(args.specId)
    if (!spec) {
      throw new ConvexError('Spec not found')
    }

    await requireProjectOwner(
      ctx,
      spec.projectId,
      'Only the project owner can delete specifications'
    )

    await ctx.db.delete(args.specId)
    return true
  },
})
