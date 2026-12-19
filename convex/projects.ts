import { v } from 'convex/values'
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
import { canvasSnapshotValidator } from './lib/canvasSnapshot'
import {
  bulkDeleteProjects,
  bulkMoveProjectsToTrash,
  bulkRestoreProjectsFromTrash,
  bulkUpdateProjectsStatus,
  createProjectRecord,
  duplicateProjectRecord,
  inviteProjectCollaborator,
  listAccessibleProjects,
  listAccessibleProjectSummaries,
  moveProjectToTrashRecord,
  removeProjectCollaboratorByEmail,
  renameProjectRecord,
  resolveRoomProjectWithAccess,
  restoreProjectFromTrashRecord,
  saveProjectCanvasRecord,
  toggleProjectFavorite,
  updateProjectTagsRecord,
  verifyProjectMemberAccess,
} from './model/projects'

export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null
    return await listAccessibleProjects(ctx, identity)
  },
})

export const listSummary = query({
  args: {
    activeAfterMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null
    return await listAccessibleProjectSummaries(ctx, identity, {
      activeAfterMs: args.activeAfterMs,
    })
  },
})

export const getById = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId)
    if (!resolved) return null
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
    return await verifyProjectMemberAccess(ctx, args.projectId)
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
    return await renameProjectRecord(ctx, args.projectId, args.name)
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
    if (!resolved) return null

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
    recipientUserId: v.optional(v.string()),
    inviterName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can invite collaborators'
    )
    await inviteProjectCollaborator(ctx, project, identity, args.email, {
      recipientUserId: args.recipientUserId,
      inviterName: args.inviterName,
    })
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
    await ctx.db.patch(args.projectId, { status: args.status, updatedAt: Date.now() })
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
    return await bulkUpdateProjectsStatus(ctx, identity, args.projectIds, args.status)
  },
})

export const bulkDelete = mutation({
  args: {
    projectIds: v.array(v.id('projects')),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    return await bulkDeleteProjects(ctx, identity, args.projectIds)
  },
})

export const moveToTrash = mutation({
  args: {
    projectId: v.id('projects'),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can move this project to Trash'
    )
    return await moveProjectToTrashRecord(ctx, project, identity)
  },
})

export const bulkMoveToTrash = mutation({
  args: {
    projectIds: v.array(v.id('projects')),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    return await bulkMoveProjectsToTrash(ctx, identity, args.projectIds)
  },
})

export const restoreFromTrash = mutation({
  args: {
    projectId: v.id('projects'),
  },
  handler: async (ctx, args) => {
    const { project } = await requireProjectOwner(
      ctx,
      args.projectId,
      'Only the project owner can restore this project'
    )
    return await restoreProjectFromTrashRecord(ctx, project)
  },
})

export const bulkRestoreFromTrash = mutation({
  args: {
    projectIds: v.array(v.id('projects')),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    return await bulkRestoreProjectsFromTrash(ctx, identity, args.projectIds)
  },
})

export const duplicate = mutation({
  args: {
    projectId: v.id('projects'),
    roomId: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectReader(ctx, args.projectId)
    return await duplicateProjectRecord(ctx, identity, project, {
      roomId: args.roomId,
      name: args.name,
    })
  },
})

export const updateTags = mutation({
  args: {
    projectId: v.id('projects'),
    tags: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireProjectOwner(ctx, args.projectId)
    return await updateProjectTagsRecord(ctx, args.projectId, args.tags)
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
    await ctx.db.patch(args.projectId, { publicAccess: args.publicAccess, updatedAt: Date.now() })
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
    snapshot: v.optional(canvasSnapshotValidator),
  },
  handler: async (ctx, args) => {
    const { identity, project } = await requireProjectMember(ctx, args.projectId)
    return await saveProjectCanvasRecord(ctx, identity, project, args)
  },
})

export const getCanvasUrl = query({
  args: { projectId: v.id('projects') },
  handler: async (ctx, args) => {
    const resolved = await resolveReadableProject(ctx, args.projectId)
    return resolved ? (resolved.project.canvasJsonPath ?? null) : null
  },
})
