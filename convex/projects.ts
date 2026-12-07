import { v, ConvexError } from 'convex/values'
import { internalQuery, mutation, query } from './_generated/server'
import {
  canManageProject,
  cascadeDeleteProject,
  requireIdentity,
  requireProjectMember,
  requireProjectOwner,
  requireProjectReader,
  resolveReadableProject,
} from './lib/access'
import {
  createProjectRecord,
  inviteProjectCollaborator,
  listAccessibleProjects,
  removeProjectCollaboratorByEmail,
  resolveRoomProjectWithAccess,
  toggleProjectFavorite,
} from './model/projects'

export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return null
    }
    return await listAccessibleProjects(ctx, identity)
  },
})

export const getById = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId)
    if (!resolved) {
      return null
    }
    const { identity, project, access } = resolved
    return {
      ...project,
      role: access.role,
      isReadOnly: access.isReadOnly,
      canManage: identity ? canManageProject(project, identity) : false,
    }
  },
})

export const verifyMemberAccess = internalQuery({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return { ok: false as const, error: 'Unauthenticated' }
    }

    const project = await ctx.db.get(args.projectId)
    if (!project) {
      return { ok: false as const, error: 'Project not found' }
    }

    const resolved = await resolveReadableProject(ctx, args.projectId, {
      requireAuthenticated: true,
      requireWritable: true,
    })
    if (!resolved) {
      return {
        ok: false as const,
        error: 'Unauthorized: You do not have edit permission for this project',
      }
    }

    return {
      ok: true as const,
      role: resolved.access.role,
      userId: identity.tokenIdentifier,
    }
  },
})

export const create = mutation({
  args: {
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    roomId: v.string(),
    templateSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    return await createProjectRecord(ctx, identity, args)
  },
})

export const rename = mutation({
  args: {
    projectId: v.id('projects'),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(ctx, args.projectId, 'Only the project owner can rename this project')

    const trimmed = args.name.trim()
    if (!trimmed) {
      throw new ConvexError('Project name cannot be empty')
    }

    await ctx.db.patch(args.projectId, {
      name: trimmed,
      updatedAt: Date.now(),
    })

    return true
  },
})

export const remove = mutation({
  args: {
    projectId: v.id('projects'),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(ctx, args.projectId, 'Only the project owner can delete this project')
    await cascadeDeleteProject(ctx, args.projectId)
    return true
  },
})

export const getCollaborators = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId, {
      requireAuthenticated: true,
      requireWritable: true,
    })
    if (!resolved) {
      return null
    }

    return await ctx.db
      .query('projectCollaborators')
      .withIndex('by_projectId_and_email', (q) => q.eq('projectId', args.projectId))
      .take(200)
  },
})

export const addCollaborator = mutation({
  args: {
    projectId: v.id('projects'),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can invite collaborators'
    )
    await inviteProjectCollaborator(ctx, project, identity, args.email)
    return true
  },
})

export const removeCollaborator = mutation({
  args: {
    projectId: v.id('projects'),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can remove collaborators'
    )
    await removeProjectCollaboratorByEmail(ctx, args.projectId, args.email)
    return true
  },
})

export const togglePin = mutation({
  args: {
    projectId: v.id('projects'),
  },
  handler: async (ctx, args) => {
    const { identity } = await requireProjectReader(ctx, args.projectId)
    return await toggleProjectFavorite(ctx, args.projectId, identity.tokenIdentifier)
  },
})

export const updateStatus = mutation({
  args: {
    projectId: v.id('projects'),
    status: v.union(v.literal('DRAFT'), v.literal('ARCHIVED'), v.literal('REVIEW')),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(ctx, args.projectId)

    await ctx.db.patch(args.projectId, {
      status: args.status,
      updatedAt: Date.now(),
    })

    return true
  },
})

export const bulkUpdateStatus = mutation({
  args: {
    projectIds: v.array(v.id('projects')),
    status: v.union(v.literal('DRAFT'), v.literal('ARCHIVED'), v.literal('REVIEW')),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)

    let processed = 0
    let skipped = 0
    for (const projectId of args.projectIds) {
      const project = await ctx.db.get(projectId)
      if (project && canManageProject(project, identity)) {
        await ctx.db.patch(projectId, { status: args.status, updatedAt: Date.now() })
        processed += 1
      } else {
        skipped += 1
      }
    }
    return { processed, skipped }
  },
})

export const bulkDelete = mutation({
  args: {
    projectIds: v.array(v.id('projects')),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)

    let processed = 0
    let skipped = 0
    for (const projectId of args.projectIds) {
      const project = await ctx.db.get(projectId)
      if (project && canManageProject(project, identity)) {
        await cascadeDeleteProject(ctx, projectId)
        processed += 1
      } else {
        skipped += 1
      }
    }
    return { processed, skipped }
  },
})

export const updateTags = mutation({
  args: {
    projectId: v.id('projects'),
    tags: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(ctx, args.projectId)

    const sanitizedTags = Array.from(
      new Set(args.tags.map((t) => t.trim()).filter((t) => t.length > 0))
    )

    await ctx.db.patch(args.projectId, {
      tags: sanitizedTags,
      updatedAt: Date.now(),
    })
    return true
  },
})

export const setPublicAccess = mutation({
  args: {
    projectId: v.id('projects'),
    publicAccess: v.union(v.literal('PRIVATE'), v.literal('VIEW_ONLY')),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can change sharing settings'
    )

    await ctx.db.patch(args.projectId, {
      publicAccess: args.publicAccess,
      updatedAt: Date.now(),
    })

    return true
  },
})

export const getByRoomId = query({
  args: {
    roomId: v.string(),
    verifiedUserId: v.optional(v.string()),
    verifiedEmail: v.optional(v.string()),
    verifiedOrgId: v.optional(v.string()),
    internalSecret: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await resolveRoomProjectWithAccess(ctx, args)
  },
})

export const saveCanvas = mutation({
  args: {
    projectId: v.id('projects'),
    canvasJsonPath: v.string(),
    nodeCount: v.optional(v.number()),
    edgeCount: v.optional(v.number()),
    // Kept loose at the argument boundary because the autosave hook sends edge
    // labels typed as `unknown`; the schema's typed `canvasSnapshot` validator
    // enforces the real shape when the document is written.
    snapshot: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectMember(ctx, args.projectId)

    await ctx.db.patch(args.projectId, {
      canvasJsonPath: args.canvasJsonPath,
      nodeCount: args.nodeCount ?? project.nodeCount,
      edgeCount: args.edgeCount ?? project.edgeCount,
      canvasSnapshot: args.snapshot ?? project.canvasSnapshot,
      lastContributorId: identity.tokenIdentifier,
      updatedAt: Date.now(),
    })

    return { success: true, canvasJsonPath: args.canvasJsonPath }
  },
})

export const getCanvasUrl = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId)
    return resolved ? (resolved.project.canvasJsonPath ?? null) : null
  },
})
