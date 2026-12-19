import { cronJobs } from 'convex/server'
import { internalMutation } from './_generated/server'
import { internal } from './_generated/api'
import { cascadeDeleteProject } from './lib/access'

export const prunePresence = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const timeout = 60 * 1000 * 5 // Prune records older than 5 minutes

    const expired = await ctx.db
      .query('presence')
      .withIndex('by_lastActive', (q) => q.lt('lastActive', now - timeout))
      .take(200)

    for (const p of expired) {
      await ctx.db.delete(p._id)
    }

    return expired.length
  },
})

export const failStaleTaskRuns = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    // A Convex action killed at the platform limit never reaches its catch
    // block; reap taskRuns stuck in "running" (B13).
    const timeout = 60 * 1000 * 15

    const running = await ctx.db
      .query('taskRuns')
      .withIndex('by_status', (q) => q.eq('status', 'running'))
      .take(200)

    let failed = 0
    for (const run of running) {
      if (now - run.startedAt <= timeout) continue
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId: run._id,
        status: 'failed',
        error: 'Timed out',
      })
      failed++
    }

    return failed
  },
})

export const purgeExpiredTrash = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const expired = await ctx.db
      .query('projects')
      .withIndex('by_trashExpiresAt', (q) => q.gt('trashExpiresAt', 0).lte('trashExpiresAt', now))
      .take(20)

    let purged = 0
    for (const project of expired) {
      if (project.trashedAt !== undefined) {
        await cascadeDeleteProject(ctx, project._id)
        purged += 1
      }
    }

    return purged
  },
})

const crons = cronJobs()
crons.interval('prune-presence', { minutes: 5 }, internal.crons.prunePresence)
crons.interval('fail-stale-task-runs', { minutes: 5 }, internal.crons.failStaleTaskRuns)
crons.interval('purge-expired-trash', { hours: 1 }, internal.crons.purgeExpiredTrash)
crons.interval('sync-cloudflare-free-models', { hours: 24 }, internal.aiModels.syncFreeModels, {})

export default crons
