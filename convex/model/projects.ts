import { ConvexError } from 'convex/values'
import type { UserIdentity } from 'convex/server'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import {
  canManageProject,
  cascadeDeleteProject,
  extractOrgContext,
  isValidEmail,
  type MinimalUserIdentity,
  normalizeEmail,
  resolveProjectAccess,
} from '../lib/access'
import { toCanvasSnapshot, type CanvasSnapshot } from '../lib/canvasSnapshot'

const ACTIVE_PRESENCE_WINDOW_MS = 60 * 1000
const PROJECT_LIST_CAP = 300

export async function listAccessibleProjects(ctx: QueryCtx, identity: UserIdentity) {
  const userIdentifier = identity.tokenIdentifier
  const { orgId } = extractOrgContext(identity)
  const rawEmail = identity.email
  const normalizedEmail = rawEmail ? normalizeEmail(rawEmail) : undefined

  const favorites = await ctx.db
    .query('favorites')
    .withIndex('by_userId', (q) => q.eq('userId', userIdentifier))
    .take(PROJECT_LIST_CAP)
  const pinnedProjectIds = new Set(favorites.map((f) => f.projectId))

  const rawPrimaryProjects = orgId
    ? await ctx.db
        .query('projects')
        .withIndex('by_orgId', (q) => q.eq('orgId', orgId))
        .take(PROJECT_LIST_CAP + 1)
    : (
        await ctx.db
          .query('projects')
          .withIndex('by_ownerId', (q) => q.eq('ownerId', userIdentifier))
          .take(PROJECT_LIST_CAP + 1)
      ).filter((p) => !p.orgId)

  const primaryTruncated = rawPrimaryProjects.length > PROJECT_LIST_CAP
  const primaryProjects = rawPrimaryProjects.slice(0, PROJECT_LIST_CAP)

  let sharedProjects: Doc<'projects'>[] = []
  let sharedTruncated = false
  if (normalizedEmail) {
    const collaborations = await ctx.db
      .query('projectCollaborators')
      .withIndex('by_email', (q) => q.eq('email', normalizedEmail))
      .take(PROJECT_LIST_CAP + 1)

    const legacyCollaborations =
      rawEmail && rawEmail !== normalizedEmail
        ? await ctx.db
            .query('projectCollaborators')
            .withIndex('by_email', (q) => q.eq('email', rawEmail))
            .take(PROJECT_LIST_CAP + 1)
        : []

    const uniqueSharedIds = Array.from(
      new Set([...collaborations, ...legacyCollaborations].map((c) => c.projectId))
    )
    sharedTruncated = uniqueSharedIds.length > PROJECT_LIST_CAP

    sharedProjects = (
      await Promise.all(
        uniqueSharedIds.slice(0, PROJECT_LIST_CAP).map((projectId) => ctx.db.get(projectId))
      )
    ).filter((p): p is Doc<'projects'> => p !== null)
  }

  const primaryProjectIds = new Set(primaryProjects.map((p) => p._id))
  const allAccessibleProjects = [
    ...primaryProjects,
    ...sharedProjects.filter((p) => !primaryProjectIds.has(p._id)),
  ]

  const cutoff = Date.now() - ACTIVE_PRESENCE_WINDOW_MS

  const projectsWithMetadata = await Promise.all(
    allAccessibleProjects.map(async (p) => {
      const presenceRows = await ctx.db
        .query('presence')
        .withIndex('by_projectId', (q) => q.eq('projectId', p._id))
        .take(100)
      const activeCount = presenceRows.filter((row) => row.lastActive > cutoff).length

      return {
        ...p,
        isPinned: pinnedProjectIds.has(p._id),
        activeUsers: activeCount,
        canManage: canManageProject(p, identity),
      }
    })
  )

  return {
    owned: projectsWithMetadata.filter((p) => primaryProjectIds.has(p._id)),
    shared: projectsWithMetadata.filter((p) => !primaryProjectIds.has(p._id)),
    activeOrgId: orgId,
    hasMore: primaryTruncated || sharedTruncated,
  }
}

export async function createProjectRecord(
  ctx: MutationCtx,
  identity: UserIdentity,
  args: {
    name?: string
    description?: string
    roomId: string
    templateSlug?: string
  }
) {
  const trimmedRoomId = args.roomId.trim()
  if (!trimmedRoomId) {
    throw new ConvexError('roomId is required')
  }

  const existingRoom = await ctx.db
    .query('projects')
    .withIndex('by_roomId', (q) => q.eq('roomId', trimmedRoomId))
    .first()
  if (existingRoom) {
    throw new ConvexError('A project with this roomId already exists')
  }

  const trimmedTemplateSlug = args.templateSlug?.trim()
  const template = trimmedTemplateSlug
    ? await ctx.db
        .query('templates')
        .withIndex('by_slug', (q) => q.eq('slug', trimmedTemplateSlug))
        .unique()
    : null

  if (trimmedTemplateSlug && !template) {
    throw new ConvexError(`Template "${trimmedTemplateSlug}" not found`)
  }

  const trimmedName = args.name?.trim()
  const name =
    trimmedName && trimmedName.length > 0 ? trimmedName : template?.name || 'Untitled Project'

  const canvasSnapshot = template ? toCanvasSnapshot(template.nodes, template.edges) : undefined

  const { orgId } = extractOrgContext(identity)
  const now = Date.now()
  return await ctx.db.insert('projects', {
    ownerId: identity.tokenIdentifier,
    ...(orgId ? { orgId } : {}),
    name,
    description: args.description?.trim() || template?.description || undefined,
    ...(template ? { templateSlug: template.slug } : {}),
    ...(template ? { tags: template.tags } : {}),
    ...(template ? { nodeCount: template.nodes.length, edgeCount: template.edges.length } : {}),
    ...(canvasSnapshot ? { canvasSnapshot } : {}),
    status: 'DRAFT',
    publicAccess: 'PRIVATE',
    roomId: trimmedRoomId,
    createdAt: now,
    updatedAt: now,
  })
}

export async function inviteProjectCollaborator(
  ctx: MutationCtx,
  project: Doc<'projects'>,
  identity: UserIdentity,
  email: string
) {
  if (!isValidEmail(email)) {
    throw new ConvexError('Invalid email address')
  }

  const normalizedEmail = normalizeEmail(email)
  if (identity.email && normalizeEmail(identity.email) === normalizedEmail) {
    throw new ConvexError('Cannot invite the project owner as a collaborator')
  }

  const existing = await ctx.db
    .query('projectCollaborators')
    .withIndex('by_projectId_and_email', (q) =>
      q.eq('projectId', project._id).eq('email', normalizedEmail)
    )
    .unique()

  if (existing) {
    throw new ConvexError('User already invited')
  }

  await ctx.db.insert('projectCollaborators', {
    projectId: project._id,
    email: normalizedEmail,
    createdAt: Date.now(),
  })

  await ctx.db.insert('notifications', {
    recipientEmail: normalizedEmail,
    type: 'collaborator_invited',
    title: 'You were invited to a project',
    message: `You now have access to ${project.name}.`,
    projectId: project._id,
    roomId: project.roomId,
    createdAt: Date.now(),
  })
}

export async function removeProjectCollaboratorByEmail(
  ctx: MutationCtx,
  projectId: Id<'projects'>,
  email: string
) {
  const normalizedEmail = normalizeEmail(email)
  let collaborator = await ctx.db
    .query('projectCollaborators')
    .withIndex('by_projectId_and_email', (q) =>
      q.eq('projectId', projectId).eq('email', normalizedEmail)
    )
    .unique()

  if (!collaborator && email !== normalizedEmail) {
    collaborator = await ctx.db
      .query('projectCollaborators')
      .withIndex('by_projectId_and_email', (q) => q.eq('projectId', projectId).eq('email', email))
      .unique()
  }

  if (!collaborator) {
    throw new ConvexError('Collaborator not found')
  }

  await ctx.db.delete(collaborator._id)
}

export async function toggleProjectFavorite(
  ctx: MutationCtx,
  projectId: Id<'projects'>,
  userId: string
): Promise<{ pinned: boolean }> {
  const favorite = await ctx.db
    .query('favorites')
    .withIndex('by_userId_and_projectId', (q) =>
      q.eq('userId', userId).eq('projectId', projectId)
    )
    .unique()

  if (favorite) {
    await ctx.db.delete(favorite._id)
    return { pinned: false }
  }

  await ctx.db.insert('favorites', {
    userId,
    projectId,
    createdAt: Date.now(),
  })
  return { pinned: true }
}

export async function resolveRoomProjectWithAccess(
  ctx: QueryCtx,
  args: {
    roomId: string
    verifiedUserId?: string
    verifiedEmail?: string
    verifiedOrgId?: string
    internalSecret?: string
  }
) {
  if (!args.roomId.trim()) {
    return null
  }

  const identity = await ctx.auth.getUserIdentity()
  const project = await ctx.db
    .query('projects')
    .withIndex('by_roomId', (q) => q.eq('roomId', args.roomId))
    .unique()

  if (!project) {
    return null
  }

  const configuredSecret = process.env.CONVEX_INTERNAL_SECRET
  const isInternalTrusted = Boolean(
    configuredSecret && args.internalSecret && args.internalSecret === configuredSecret
  )

  const verifiedContext = isInternalTrusted
    ? {
        userId: args.verifiedUserId,
        email: args.verifiedEmail,
        orgId: args.verifiedOrgId,
      }
    : undefined

  const access = await resolveProjectAccess(ctx, project, identity, verifiedContext)
  if (!access) {
    return null
  }

  const effectiveUser: UserIdentity | MinimalUserIdentity | null =
    identity ??
    (verifiedContext?.userId
      ? { tokenIdentifier: verifiedContext.userId, subject: verifiedContext.userId }
      : null)

  return {
    ...project,
    role: access.role,
    isReadOnly: access.isReadOnly,
    canManage: effectiveUser
      ? canManageProject(project, effectiveUser, verifiedContext?.userId)
      : false,
  }
}

export async function verifyProjectMemberAccess(ctx: QueryCtx, projectId: Id<'projects'>) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) {
    return { ok: false as const, error: 'Unauthenticated' }
  }

  const project = await ctx.db.get(projectId)
  if (!project) {
    return { ok: false as const, error: 'Project not found' }
  }

  const access = await resolveProjectAccess(ctx, project, identity)
  if (!access || access.isReadOnly) {
    return {
      ok: false as const,
      error: 'Unauthorized: You do not have edit permission for this project',
    }
  }

  return {
    ok: true as const,
    role: access.role,
    userId: identity.tokenIdentifier,
  }
}

export async function renameProjectRecord(
  ctx: MutationCtx,
  projectId: Id<'projects'>,
  name: string
) {
  const trimmed = name.trim()
  if (!trimmed) {
    throw new ConvexError('Project name cannot be empty')
  }
  await ctx.db.patch(projectId, { name: trimmed, updatedAt: Date.now() })
  return true
}

export async function bulkApplyProjectAction(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[],
  onAuthorized: (projectId: Id<'projects'>) => Promise<void>
): Promise<{ processed: number; skipped: number }> {
  let processed = 0
  let skipped = 0
  for (const projectId of projectIds) {
    const project = await ctx.db.get(projectId)
    if (project && canManageProject(project, identity)) {
      await onAuthorized(projectId)
      processed += 1
    } else {
      skipped += 1
    }
  }
  return { processed, skipped }
}

export async function bulkUpdateProjectsStatus(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[],
  status: 'DRAFT' | 'ARCHIVED' | 'REVIEW'
) {
  return bulkApplyProjectAction(ctx, identity, projectIds, async (projectId) => {
    await ctx.db.patch(projectId, { status, updatedAt: Date.now() })
  })
}

export async function bulkDeleteProjects(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[]
) {
  return bulkApplyProjectAction(ctx, identity, projectIds, async (projectId) => {
    await cascadeDeleteProject(ctx, projectId)
  })
}

export async function updateProjectTagsRecord(
  ctx: MutationCtx,
  projectId: Id<'projects'>,
  tags: readonly string[]
) {
  const sanitizedTags = Array.from(
    new Set(tags.map((t) => t.trim()).filter((t) => t.length > 0))
  )
  await ctx.db.patch(projectId, { tags: sanitizedTags, updatedAt: Date.now() })
  return true
}

export async function saveProjectCanvasRecord(
  ctx: MutationCtx,
  identity: UserIdentity,
  project: Doc<'projects'>,
  args: {
    canvasJsonPath: string
    nodeCount?: number
    edgeCount?: number
    snapshot?: CanvasSnapshot
  }
) {
  await ctx.db.patch(project._id, {
    canvasJsonPath: args.canvasJsonPath,
    nodeCount: args.nodeCount ?? project.nodeCount,
    edgeCount: args.edgeCount ?? project.edgeCount,
    canvasSnapshot: args.snapshot ?? project.canvasSnapshot,
    lastContributorId: identity.tokenIdentifier,
    updatedAt: Date.now(),
  })

  return { success: true, canvasJsonPath: args.canvasJsonPath }
}
