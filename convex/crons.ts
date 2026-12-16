import { cronJobs } from 'convex/server'
import { internalMutation } from './_generated/server'
import { internal } from './_generated/api'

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

const crons = cronJobs()
crons.interval('prune-presence', { minutes: 5 }, internal.crons.prunePresence)
crons.interval('fail-stale-task-runs', { minutes: 5 }, internal.crons.failStaleTaskRuns)
crons.interval('sync-nim-free-models', { hours: 24 }, internal.aiModels.syncFreeModels, {})

export default crons
