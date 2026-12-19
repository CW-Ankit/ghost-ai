import { v } from 'convex/values'
import { internalMutation, query, type MutationCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { normalizeEmail, resolveReadableProject } from './lib/access'

/**
 * Best-effort resolution of the project owner's email (B14). The projects
 * table stores the owner as a Clerk token identifier and there is no users
 * table, so for personal projects (no org) the owner's email is recovered
 * from the task-run history: any initiator email that is not a collaborator
 * must be the owner, because owners and collaborators are the only identities
 * with edit access to a personal project. Returns null when it cannot be
 * determined (e.g. org projects, where members access projects via org role).
 */
async function resolveOwnerEmail(
  ctx: MutationCtx,
  project: Doc<'projects'>,
  collaboratorEmails: Set<string>
): Promise<string | null> {
  if (project.orgId) return null

  const runs = await ctx.db
    .query('taskRuns')
    .withIndex('by_projectId', (q) => q.eq('projectId', project._id))
    .take(100)

  for (const run of runs) {
    if (!run.initiatedByEmail) continue
    const email = normalizeEmail(run.initiatedByEmail)
    if (!collaboratorEmails.has(email)) return email
  }
  return null
}

// --- Internal mutations for task run management ---

export const insertTaskRun = internalMutation({
  args: {
    projectId: v.id('projects'),
    type: v.union(v.literal('design'), v.literal('spec')),
    status: v.optional(v.union(v.literal('pending'), v.literal('running'))),
    prompt: v.optional(v.string()),
    initiatedByEmail: v.optional(v.string()),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('taskRuns', {
      projectId: args.projectId,
      type: args.type,
      status: args.status ?? 'pending',
      prompt: args.prompt,
      initiatedByEmail: args.initiatedByEmail,
      model: args.model,
      effort: args.effort,
      startedAt: Date.now(),
    })
  },
})

export const patchTaskRun = internalMutation({
  args: {
    taskRunId: v.id('taskRuns'),
    status: v.union(
      v.literal('pending'),
      v.literal('running'),
      v.literal('completed'),
      v.literal('failed')
    ),
    model: v.optional(v.string()),
    usage: v.optional(
      v.object({
        promptTokens: v.number(),
        completionTokens: v.number(),
        totalTokens: v.number(),
      })
    ),
    result: v.optional(v.any()),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const taskRun = await ctx.db.get(args.taskRunId)
    if (!taskRun) return

    const updates: {
      status: 'pending' | 'running' | 'completed' | 'failed'
      model?: string
      usage?: {
        promptTokens: number
        completionTokens: number
        totalTokens: number
      }
      result?: unknown
      error?: string
      completedAt?: number
    } = { status: args.status }

    if (args.model !== undefined) updates.model = args.model
    if (args.usage !== undefined) updates.usage = args.usage
    if (args.result !== undefined) updates.result = args.result
    if (args.error !== undefined) updates.error = args.error
    if (args.status === 'completed' || args.status === 'failed') {
      updates.completedAt = Date.now()
    }
    await ctx.db.patch(args.taskRunId, updates)

    if (
      (args.status === 'completed' || args.status === 'failed') &&
      taskRun.status !== 'completed' &&
      taskRun.status !== 'failed'
    ) {
      const project = await ctx.db.get(taskRun.projectId)
      if (project) {
        const recipients = new Set<string>()
        if (taskRun.initiatedByEmail) recipients.add(normalizeEmail(taskRun.initiatedByEmail))
        const collaborators = await ctx.db
          .query('projectCollaborators')
          .withIndex('by_projectId_and_email', (q) => q.eq('projectId', project._id))
          .take(500)
        const collaboratorEmails = new Set<string>()
        const recipientUserIdByEmail = new Map<string, string>()
        for (const collaborator of collaborators) {
          const email = normalizeEmail(collaborator.email)
          collaboratorEmails.add(email)
          recipients.add(email)
          if (collaborator.userId) {
            recipientUserIdByEmail.set(email, collaborator.userId)
          }
        }
        // The owner can never be a collaborator (addCollaborator guard), so
        // include them explicitly in AI notifications (B14).
        const ownerEmail = await resolveOwnerEmail(ctx, project, collaboratorEmails)
        if (ownerEmail) recipients.add(ownerEmail)

        const failed = args.status === 'failed'
        const type = failed ? 'ai_failed' : taskRun.type === 'design' ? 'design_completed' : 'spec_completed'
        const title = failed
          ? 'AI task needs attention'
          : taskRun.type === 'design'
            ? 'Architecture is ready'
            : 'Specification is ready'
        const message = failed
          ? `${taskRun.type === 'design' ? 'Architecture' : 'Specification'} generation failed for ${project.name}.`
          : `${taskRun.type === 'design' ? 'Architecture' : 'Specification'} generation finished for ${project.name}.`

        for (const recipientEmail of recipients) {
          const recipientUserId = recipientUserIdByEmail.get(recipientEmail)
          await ctx.db.insert('notifications', {
            recipientEmail,
            ...(recipientUserId ? { recipientUserId } : {}),
            type,
            title,
            message,
            projectId: project._id,
            roomId: project.roomId,
            createdAt: Date.now(),
          })
        }
      }
    }
  },
})

export const insertSpec = internalMutation({
  args: {
    projectId: v.id('projects'),
    taskRunId: v.id('taskRuns'),
    title: v.string(),
    filePath: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('specs', {
      projectId: args.projectId,
      taskRunId: args.taskRunId,
      title: args.title,
      filePath: args.filePath,
      status: 'ready',
      createdAt: Date.now(),
    })
  },
})

// --- Public queries for task runs (project access enforced) ---

export const getTaskRun = query({
  args: { taskRunId: v.id('taskRuns') },
  handler: async (ctx, args) => {
    const taskRun = await ctx.db.get(args.taskRunId)
    if (!taskRun) return null

    const resolved = await resolveReadableProject(ctx, taskRun.projectId, {
      requireAuthenticated: true,
    })
    return resolved ? taskRun : null
  },
})

export const getLatestTaskRun = query({
  args: {
    projectId: v.id('projects'),
    type: v.union(v.literal('design'), v.literal('spec')),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId, {
      requireAuthenticated: true,
    })
    if (!resolved) return null

    const runs = await ctx.db
      .query('taskRuns')
      .withIndex('by_projectId_and_type', (q) =>
        q.eq('projectId', args.projectId).eq('type', args.type)
      )
      .order('desc')
      .take(1)

    return runs[0] ?? null
  },
})

export const getTaskRunsByProject = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId, {
      requireAuthenticated: true,
    })
    if (!resolved) return null

    return await ctx.db
      .query('taskRuns')
      .withIndex('by_projectId', (q) => q.eq('projectId', args.projectId))
      .order('desc')
      .take(20)
  },
})
