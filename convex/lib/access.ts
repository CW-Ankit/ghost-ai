import { ConvexError } from 'convex/values'
import type { UserIdentity } from 'convex/server'
import type { Doc, Id, TableNames } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type ProjectRole = 'owner' | 'editor' | 'viewer'

/**
 * Minimal identity shape trusted from a server-side caller that has already
 * verified the user (e.g. `projects.getByRoomId` with a matching internal
 * secret). It carries only the fields ownership checks need.
 */
export interface MinimalUserIdentity {
  tokenIdentifier: string
  subject: string
}

export type IdentityLike = UserIdentity | MinimalUserIdentity | null

export interface ProjectAccessResult {
  role: ProjectRole
  isReadOnly: boolean
}

export interface OrgContext {
  orgId: string | null
  orgRole: string | null
  isOrgAdmin: boolean
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

/**
 * Extracts optional Clerk organization claims from Convex UserIdentity.
 * Supports both standard JWT template claims (`org_id`, `org_role`) and
 * Clerk Session Token v2 compact organization claims (`o.id`, `o.rol`).
 */
export function extractOrgContext(identity: IdentityLike): OrgContext {
  if (!identity) {
    return { orgId: null, orgRole: null, isOrgAdmin: false }
  }

  const claims = identity as unknown as Record<string, unknown>
  const compactOrg =
    claims.o && typeof claims.o === 'object' && !Array.isArray(claims.o)
      ? (claims.o as Record<string, unknown>)
      : null

  const orgId =
    readNonEmptyString(claims.org_id) ??
    readNonEmptyString(claims.orgId) ??
    readNonEmptyString(compactOrg?.id)

  const orgRole =
    readNonEmptyString(claims.org_role) ??
    readNonEmptyString(claims.orgRole) ??
    readNonEmptyString(compactOrg?.rol)

  const isOrgAdmin = orgRole === 'org:admin' || orgRole === 'admin'

  return { orgId, orgRole, isOrgAdmin }
}

/**
 * Returns true if the authenticated user or verified user ID matches the project's owner.
 * Supports matching against both tokenIdentifier (`https://domain|user_123`) and subject (`user_123`).
 */
export function isOwnerIdentity(
  project: Doc<'projects'>,
  identity: IdentityLike,
  fallbackUserId?: string | null
): boolean {
  if (identity) {
    if (
      project.ownerId === identity.tokenIdentifier ||
      project.ownerId === identity.subject ||
      identity.tokenIdentifier.endsWith(`|${project.ownerId}`) ||
      project.ownerId.endsWith(`|${identity.subject}`)
    ) {
      return true
    }
  }
  if (fallbackUserId) {
    if (project.ownerId === fallbackUserId || project.ownerId.endsWith(`|${fallbackUserId}`)) {
      return true
    }
  }
  return false
}

/**
 * Returns true if the authenticated user can perform owner/admin actions on a project.
 * Personal projects require matching `ownerId`; organization projects require active
 * membership in `project.orgId` as either an org admin or the project creator.
 */
export function canManageProject(
  project: Doc<'projects'>,
  identity: UserIdentity | MinimalUserIdentity,
  fallbackUserId?: string | null
): boolean {
  const isOwner = isOwnerIdentity(project, identity, fallbackUserId)
  if (project.orgId) {
    const orgCtx = extractOrgContext(identity)
    return (orgCtx.orgId === project.orgId && orgCtx.isOrgAdmin) || isOwner
  }
  return isOwner
}

/**
 * Normalizes email addresses for consistent collaborator indexing and lookup.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/**
 * Validates basic email syntax before persisting collaborator invitations.
 */
export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email))
}

/**
 * Ensures the request has a valid authenticated Clerk/Convex user identity.
 */
export async function requireIdentity(ctx: QueryCtx | MutationCtx): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) {
    throw new ConvexError('Unauthenticated')
  }
  return identity
}

/**
 * Checks whether an authenticated user is listed as a collaborator on a project.
 */
export async function isProjectCollaborator(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<'projects'>,
  email: string | undefined
): Promise<boolean> {
  if (!email) return false

  const normalized = normalizeEmail(email)
  const match = await ctx.db
    .query('projectCollaborators')
    .withIndex('by_projectId_and_email', (q) =>
      q.eq('projectId', projectId).eq('email', normalized)
    )
    .unique()

  if (match) return true

  // Support legacy un-normalized emails stored prior to normalization
  if (normalized !== email) {
    const legacyMatch = await ctx.db
      .query('projectCollaborators')
      .withIndex('by_projectId_and_email', (q) => q.eq('projectId', projectId).eq('email', email))
      .unique()
    if (legacyMatch) return true
  }

  return false
}

/**
 * Resolves a user's effective role and read-only state for a project,
 * or returns null when access is denied.
 */
export async function resolveProjectAccess(
  ctx: QueryCtx | MutationCtx,
  project: Doc<'projects'>,
  identity: UserIdentity | null,
  verifiedContext?: {
    userId?: string | null
    email?: string | null
    orgId?: string | null
  }
): Promise<ProjectAccessResult | null> {
  const effectiveUserId = identity?.subject || verifiedContext?.userId || null
  const effectiveEmail = identity?.email || verifiedContext?.email || null
  const effectiveOrgId = extractOrgContext(identity).orgId || verifiedContext?.orgId || null
  const isOrgAdmin = extractOrgContext(identity).isOrgAdmin

  // 1. Direct owner access (creator/owner always has owner access)
  if (isOwnerIdentity(project, identity, effectiveUserId)) {
    return { role: 'owner', isReadOnly: false }
  }

  // 2. Organization membership access
  if (project.orgId && effectiveOrgId === project.orgId) {
    return { role: isOrgAdmin ? 'owner' : 'editor', isReadOnly: false }
  }

  // 3. Email collaborator access
  if (effectiveEmail && (await isProjectCollaborator(ctx, project._id, effectiveEmail))) {
    return { role: 'editor', isReadOnly: false }
  }

  // 4. Public view-only access
  if (project.publicAccess === 'VIEW_ONLY') {
    return { role: 'viewer', isReadOnly: true }
  }

  return null
}

/**
 * Resolves read access to a project without throwing, returning null when the
 * project is missing, the caller lacks access, or optional auth/write
 * requirements are not met.
 */
export async function resolveReadableProject(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<'projects'>,
  options: { requireAuthenticated?: boolean; requireWritable?: boolean } = {}
): Promise<{
  identity: UserIdentity | null
  project: Doc<'projects'>
  access: ProjectAccessResult
} | null> {
  const identity = await ctx.auth.getUserIdentity()
  if (options.requireAuthenticated && !identity) {
    return null
  }

  const project = await ctx.db.get(projectId)
  if (!project) {
    return null
  }

  const access = await resolveProjectAccess(ctx, project, identity)
  if (!access) {
    return null
  }
  if (options.requireWritable && access.isReadOnly) {
    return null
  }

  return { identity, project, access }
}

/**
 * Verifies the caller is authenticated and has at least read access to the
 * project (owner, org member, collaborator, or public VIEW_ONLY).
 */
export async function requireProjectReader(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<'projects'>
): Promise<{
  identity: UserIdentity
  project: Doc<'projects'>
  access: ProjectAccessResult
}> {
  const identity = await requireIdentity(ctx)
  const project = await ctx.db.get(projectId)
  if (!project) {
    throw new ConvexError('Project not found')
  }

  const access = await resolveProjectAccess(ctx, project, identity)
  if (!access) {
    throw new ConvexError('Unauthorized')
  }

  return { identity, project, access }
}

/**
 * Verifies the caller is authenticated and is an owner or collaborator (write access).
 */
export async function requireProjectMember(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<'projects'>
): Promise<{
  identity: UserIdentity
  project: Doc<'projects'>
  role: 'owner' | 'editor'
}> {
  const identity = await requireIdentity(ctx)
  const project = await ctx.db.get(projectId)
  if (!project) {
    throw new ConvexError('Project not found')
  }

  const access = await resolveProjectAccess(ctx, project, identity)
  if (!access || access.isReadOnly) {
    throw new ConvexError('Unauthorized: You do not have edit permission for this project')
  }

  return {
    identity,
    project,
    role: access.role as 'owner' | 'editor',
  }
}

/**
 * Verifies the caller is authenticated and can manage the project
 * (sole owner for personal projects, or creator / org admin for organization projects).
 */
export async function requireProjectOwner(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<'projects'>,
  unauthorizedMessage = 'Project not found or unauthorized'
): Promise<{
  identity: UserIdentity
  project: Doc<'projects'>
}> {
  const identity = await requireIdentity(ctx)
  const project = await ctx.db.get(projectId)
  if (!project) {
    throw new ConvexError('Project not found')
  }
  if (!canManageProject(project, identity)) {
    throw new ConvexError(unauthorizedMessage)
  }

  return { identity, project }
}

/**
 * Upper bound on dependent rows removed by a single cascade. Sized so one
 * invocation stays well inside Convex's per-transaction document limits
 * (reads and writes are each capped around 8192): 6000 deletes plus index
 * scans leaves headroom for the project document itself.
 */
const CASCADE_BATCH_SIZE = 100
const CASCADE_MAX_DELETES = 6000

interface DeletableRow {
  _id: Id<TableNames>
}

/**
 * Deletes a project and all dependent records across collaborators, favorites,
 * presence, taskRuns, specs, and notifications. Each table is drained in
 * indexed batches until empty, bounded by CASCADE_MAX_DELETES per invocation.
 * If a project still has dependents when the budget is spent, the mutation
 * throws so the transaction rolls back atomically - rows are never orphaned.
 * Retrying the delete then removes a further batch.
 */
export async function cascadeDeleteProject(
  ctx: MutationCtx,
  projectId: Id<'projects'>
): Promise<void> {
  let budget = CASCADE_MAX_DELETES

  const drain = async (fetchBatch: (size: number) => Promise<DeletableRow[]>) => {
    while (budget > 0) {
      const size = Math.min(CASCADE_BATCH_SIZE, budget)
      const batch = await fetchBatch(size)
      if (batch.length === 0) return
      for (const row of batch) {
        await ctx.db.delete(row._id)
      }
      budget -= batch.length
      if (batch.length < size) return
    }
    // Budget exhausted mid-table: confirm rows actually remain before failing.
    const leftover = await fetchBatch(1)
    if (leftover.length > 0) {
      throw new ConvexError(
        'Project has too many dependent records to delete in one operation'
      )
    }
  }

  await drain((size) =>
    ctx.db
      .query('projectCollaborators')
      .withIndex('by_projectId_and_email', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await drain((size) =>
    ctx.db
      .query('favorites')
      .withIndex('by_projectId', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await drain((size) =>
    ctx.db
      .query('presence')
      .withIndex('by_projectId', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await drain((size) =>
    ctx.db
      .query('taskRuns')
      .withIndex('by_projectId', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await drain((size) =>
    ctx.db
      .query('specs')
      .withIndex('by_projectId', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await drain((size) =>
    ctx.db
      .query('notifications')
      .withIndex('by_projectId', (q) => q.eq('projectId', projectId))
      .take(size)
  )

  await ctx.db.delete(projectId)
}
