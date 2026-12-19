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
import { getAccountScopeKey, getPlanConfig, resolvePlanId } from '../lib/plans'

const ACTIVE_PRESENCE_WINDOW_MS = 60 * 1000
const ACTIVE_PRESENCE_QUERY_CAP = 1000
const PROJECT_LIST_CAP = 300
const DAY_MS = 24 * 60 * 60 * 1000

export interface ListAccessibleProjectsOptions {
  activeAfterMs?: number
}

function omitCanvasSnapshot<T extends Doc<'projects'>>(project: T): Omit<T, 'canvasSnapshot'> {
  const { canvasSnapshot: _omitted, ...summary } = project
  return summary
}

async function loadAccessibleProjectsData(
  ctx: QueryCtx,
  identity: UserIdentity,
  options?: ListAccessibleProjectsOptions
) {
  const userIdentifier = identity.tokenIdentifier
  const subjectId = identity.subject
  const { orgId } = extractOrgContext(identity)
  const rawEmail = identity.email
  const normalizedEmail = rawEmail ? normalizeEmail(rawEmail) : undefined
  const cutoff = options?.activeAfterMs ?? Date.now() - ACTIVE_PRESENCE_WINDOW_MS

  const [
    favorites,
    subjectFavorites,
    rawPrimaryProjects,
    collabByUser,
    collabByEmail,
    legacyCollabByEmail,
    activePresenceRows,
  ] = await Promise.all([
    ctx.db
      .query('favorites')
      .withIndex('by_userId', (q) => q.eq('userId', userIdentifier))
      .take(PROJECT_LIST_CAP),
    subjectId && subjectId !== userIdentifier
      ? ctx.db
          .query('favorites')
          .withIndex('by_userId', (q) => q.eq('userId', subjectId))
          .take(PROJECT_LIST_CAP)
      : Promise.resolve([]),
    orgId
      ? ctx.db
          .query('projects')
          .withIndex('by_orgId', (q) => q.eq('orgId', orgId))
          .take(PROJECT_LIST_CAP + 1)
      : ctx.db
          .query('projects')
          .withIndex('by_ownerId', (q) => q.eq('ownerId', userIdentifier))
          .take(PROJECT_LIST_CAP + 1)
          .then((rows) => rows.filter((p) => !p.orgId)),
    subjectId
      ? ctx.db
          .query('projectCollaborators')
          .withIndex('by_userId', (q) => q.eq('userId', subjectId))
          .take(PROJECT_LIST_CAP + 1)
      : Promise.resolve([]),
    normalizedEmail
      ? ctx.db
          .query('projectCollaborators')
          .withIndex('by_email', (q) => q.eq('email', normalizedEmail))
          .take(PROJECT_LIST_CAP + 1)
      : Promise.resolve([]),
    normalizedEmail && rawEmail && rawEmail !== normalizedEmail
      ? ctx.db
          .query('projectCollaborators')
          .withIndex('by_email', (q) => q.eq('email', rawEmail))
          .take(PROJECT_LIST_CAP + 1)
      : Promise.resolve([]),
    ctx.db
      .query('presence')
      .withIndex('by_lastActive', (q) => q.gt('lastActive', cutoff))
      .order('desc')
      .take(ACTIVE_PRESENCE_QUERY_CAP),
  ])

  const pinnedProjectIds = new Set([...favorites, ...subjectFavorites].map((f) => f.projectId))

  const primaryTruncated = rawPrimaryProjects.length > PROJECT_LIST_CAP
  const primaryProjects = rawPrimaryProjects.slice(0, PROJECT_LIST_CAP)

  const collabMatches: Doc<'projectCollaborators'>[] = [
    ...collabByUser,
    ...collabByEmail,
    ...legacyCollabByEmail,
  ]

  let sharedProjects: Doc<'projects'>[] = []
  let sharedTruncated = false
  if (collabMatches.length > 0) {
    const uniqueSharedIds = Array.from(new Set(collabMatches.map((c) => c.projectId)))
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
  const accessibleProjectIds = new Set(allAccessibleProjects.map((p) => p._id))

  const activeCountByProject = new Map<Id<'projects'>, number>()
  for (const row of activePresenceRows) {
    if (!accessibleProjectIds.has(row.projectId)) continue
    activeCountByProject.set(row.projectId, (activeCountByProject.get(row.projectId) ?? 0) + 1)
  }

  return {
    allAccessibleProjects,
    primaryProjectIds,
    pinnedProjectIds,
    activeCountByProject,
    orgId,
    hasMore: primaryTruncated || sharedTruncated,
  }
}

export async function listAccessibleProjects(
  ctx: QueryCtx,
  identity: UserIdentity,
  options?: ListAccessibleProjectsOptions
) {
  const {
    allAccessibleProjects,
    primaryProjectIds,
    pinnedProjectIds,
    activeCountByProject,
    orgId,
    hasMore,
  } = await loadAccessibleProjectsData(ctx, identity, options)

  const projectsWithMetadata = allAccessibleProjects.map((p) => ({
    ...p,
    isPinned: pinnedProjectIds.has(p._id),
    activeUsers: activeCountByProject.get(p._id) ?? 0,
    canManage: canManageProject(p, identity),
  }))

  const activeProjects = projectsWithMetadata.filter((p) => p.trashedAt === undefined)
  const trashedProjects = projectsWithMetadata.filter(
    (p) => p.trashedAt !== undefined && p.canManage
  )

  return {
    owned: activeProjects.filter((p) => primaryProjectIds.has(p._id)),
    shared: activeProjects.filter((p) => !primaryProjectIds.has(p._id)),
    trashed: trashedProjects,
    activeOrgId: orgId,
    hasMore,
  }
}

export async function listAccessibleProjectSummaries(
  ctx: QueryCtx,
  identity: UserIdentity,
  options?: ListAccessibleProjectsOptions
) {
  const {
    allAccessibleProjects,
    primaryProjectIds,
    pinnedProjectIds,
    activeCountByProject,
    orgId,
    hasMore,
  } = await loadAccessibleProjectsData(ctx, identity, options)

  const projectsWithMetadata = allAccessibleProjects.map((p) => ({
    ...omitCanvasSnapshot(p),
    isPinned: pinnedProjectIds.has(p._id),
    activeUsers: activeCountByProject.get(p._id) ?? 0,
    canManage: canManageProject(p, identity),
  }))

  const activeProjects = projectsWithMetadata.filter((p) => p.trashedAt === undefined)
  const trashedProjects = projectsWithMetadata.filter(
    (p) => p.trashedAt !== undefined && p.canManage
  )

  return {
    owned: activeProjects.filter((p) => primaryProjectIds.has(p._id)),
    shared: activeProjects.filter((p) => !primaryProjectIds.has(p._id)),
    trashed: trashedProjects,
    activeOrgId: orgId,
    hasMore,
  }
}

async function getAccountPlanConfig(
  ctx: MutationCtx,
  ownerId: string,
  orgId?: string | null
) {
  const scopeKey = getAccountScopeKey(ownerId, orgId)
  const planRow = await ctx.db
    .query('accountPlans')
    .withIndex('by_scopeKey', (q) => q.eq('scopeKey', scopeKey))
    .unique()
  return getPlanConfig(resolvePlanId(planRow?.plan))
}

async function assertCanCreateProject(
  ctx: MutationCtx,
  identity: UserIdentity,
  orgId?: string | null
) {
  const planConfig = await getAccountPlanConfig(ctx, identity.tokenIdentifier, orgId)
  if (planConfig.maxProjects === null) return

  const rawProjects = orgId
    ? await ctx.db
        .query('projects')
        .withIndex('by_orgId', (q) => q.eq('orgId', orgId))
        .take(planConfig.maxProjects + 50)
    : (
        await ctx.db
          .query('projects')
          .withIndex('by_ownerId', (q) => q.eq('ownerId', identity.tokenIdentifier))
          .take(planConfig.maxProjects + 50)
      ).filter((p) => !p.orgId)

  const activeCount = rawProjects.filter((p) => p.trashedAt === undefined).length
  if (activeCount >= planConfig.maxProjects) {
    throw new ConvexError(
      `Project limit reached (${activeCount}/${planConfig.maxProjects} active projects on the ${planConfig.name} plan). Delete or move a project to Trash, or upgrade for unlimited projects.`
    )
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
  await assertCanCreateProject(ctx, identity, orgId)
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
  email: string,
  options?: { recipientUserId?: string; inviterName?: string }
) {
  if (!isValidEmail(email)) {
    throw new ConvexError('Invalid email address')
  }

  const normalizedEmail = normalizeEmail(email)
  if (identity.email && normalizeEmail(identity.email) === normalizedEmail) {
    throw new ConvexError('Cannot invite the project owner as a collaborator')
  }
  if (options?.recipientUserId && options.recipientUserId === identity.subject) {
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

  const recipientUserId = options?.recipientUserId?.trim() || undefined
  const inviterName = options?.inviterName?.trim() || identity.name || undefined
  const now = Date.now()

  await ctx.db.insert('projectCollaborators', {
    projectId: project._id,
    email: normalizedEmail,
    ...(recipientUserId ? { userId: recipientUserId } : {}),
    createdAt: now,
  })

  await ctx.db.insert('notifications', {
    recipientEmail: normalizedEmail,
    ...(recipientUserId ? { recipientUserId } : {}),
    type: 'collaborator_invited',
    title: 'Project invitation',
    message: inviterName
      ? `${inviterName} invited you to collaborate on ${project.name}.`
      : `You were invited to collaborate on ${project.name}.`,
    projectId: project._id,
    roomId: project.roomId,
    ...(inviterName ? { inviterName } : {}),
    createdAt: now,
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
  onAuthorized: (project: Doc<'projects'>) => Promise<void>
): Promise<{ processed: number; skipped: number }> {
  let processed = 0
  let skipped = 0
  for (const projectId of projectIds) {
    const project = await ctx.db.get(projectId)
    if (project && canManageProject(project, identity)) {
      await onAuthorized(project)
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
  return bulkApplyProjectAction(ctx, identity, projectIds, async (project) => {
    await ctx.db.patch(project._id, { status, updatedAt: Date.now() })
  })
}

export async function bulkDeleteProjects(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[]
) {
  return bulkApplyProjectAction(ctx, identity, projectIds, async (project) => {
    await cascadeDeleteProject(ctx, project._id)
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

export async function moveProjectToTrashRecord(
  ctx: MutationCtx,
  project: Doc<'projects'>,
  identity: UserIdentity
) {
  const now = Date.now()
  if (project.trashedAt !== undefined) return true
  const planConfig = await getAccountPlanConfig(ctx, project.ownerId, project.orgId)
  await ctx.db.patch(project._id, {
    trashedAt: now,
    trashExpiresAt: now + planConfig.trashRetentionDays * DAY_MS,
    trashedBy: identity.tokenIdentifier,
    preTrashStatus: project.status,
    updatedAt: now,
  })
  return true
}

export async function restoreProjectFromTrashRecord(
  ctx: MutationCtx,
  project: Doc<'projects'>
) {
  if (project.trashedAt === undefined) return true
  const restoredStatus = project.preTrashStatus ?? 'DRAFT'
  await ctx.db.patch(project._id, {
    trashedAt: undefined,
    trashExpiresAt: undefined,
    trashedBy: undefined,
    preTrashStatus: undefined,
    status: restoredStatus,
    updatedAt: Date.now(),
  })
  return true
}

export async function bulkMoveProjectsToTrash(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[]
) {
  const now = Date.now()
  const retentionCache = new Map<string, number>()
  return bulkApplyProjectAction(ctx, identity, projectIds, async (project) => {
    if (project.trashedAt !== undefined) return
    const scopeKey = getAccountScopeKey(project.ownerId, project.orgId)
    let retentionDays = retentionCache.get(scopeKey)
    if (retentionDays === undefined) {
      const planConfig = await getAccountPlanConfig(ctx, project.ownerId, project.orgId)
      retentionDays = planConfig.trashRetentionDays
      retentionCache.set(scopeKey, retentionDays)
    }
    await ctx.db.patch(project._id, {
      trashedAt: now,
      trashExpiresAt: now + retentionDays * DAY_MS,
      trashedBy: identity.tokenIdentifier,
      preTrashStatus: project.status,
      updatedAt: now,
    })
  })
}

export async function bulkRestoreProjectsFromTrash(
  ctx: MutationCtx,
  identity: UserIdentity,
  projectIds: readonly Id<'projects'>[]
) {
  return bulkApplyProjectAction(ctx, identity, projectIds, async (project) => {
    if (project.trashedAt === undefined) return
    await ctx.db.patch(project._id, {
      trashedAt: undefined,
      trashExpiresAt: undefined,
      trashedBy: undefined,
      preTrashStatus: undefined,
      status: project.preTrashStatus ?? 'DRAFT',
      updatedAt: Date.now(),
    })
  })
}

export async function duplicateProjectRecord(
  ctx: MutationCtx,
  identity: UserIdentity,
  source: Doc<'projects'>,
  args: { roomId: string; name?: string }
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

  const { orgId } = extractOrgContext(identity)
  await assertCanCreateProject(ctx, identity, orgId)
  const now = Date.now()
  const copyName = args.name?.trim() || `${source.name} (Copy)`

  return await ctx.db.insert('projects', {
    ownerId: identity.tokenIdentifier,
    ...(orgId ? { orgId } : {}),
    name: copyName,
    ...(source.description ? { description: source.description } : {}),
    ...(source.templateSlug ? { templateSlug: source.templateSlug } : {}),
    ...(source.tags && source.tags.length > 0 ? { tags: source.tags } : {}),
    ...(source.nodeCount !== undefined ? { nodeCount: source.nodeCount } : {}),
    ...(source.edgeCount !== undefined ? { edgeCount: source.edgeCount } : {}),
    ...(source.canvasSnapshot ? { canvasSnapshot: source.canvasSnapshot } : {}),
    ...(source.canvasJsonPath && source.canvasJsonPath.startsWith('data:')
      ? { canvasJsonPath: source.canvasJsonPath }
      : {}),
    status: 'DRAFT',
    publicAccess: 'PRIVATE',
    roomId: trimmedRoomId,
    createdAt: now,
    updatedAt: now,
  })
}
