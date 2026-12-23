import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import {
  templateComplexityValidator,
  templateEdgeValidator,
  templateNodeValidator,
} from './lib/templateValidators'
import { canvasSnapshotValidator } from './lib/canvasSnapshot'

export default defineSchema({
  projects: defineTable({
    ownerId: v.string(),
    orgId: v.optional(v.string()),
    name: v.string(),
    description: v.optional(v.string()),
    templateSlug: v.optional(v.string()),
    status: v.union(v.literal('DRAFT'), v.literal('ARCHIVED'), v.literal('REVIEW')),
    publicAccess: v.optional(v.union(v.literal('PRIVATE'), v.literal('VIEW_ONLY'))),
    roomId: v.string(),
    canvasJsonPath: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    pinned: v.optional(v.boolean()),
    lastAccessedAt: v.optional(v.number()),
    nodeCount: v.optional(v.number()),
    edgeCount: v.optional(v.number()),
    lastContributorId: v.optional(v.string()),
    canvasSnapshot: v.optional(canvasSnapshotValidator),
    tags: v.optional(v.array(v.string())),
    trashedAt: v.optional(v.number()),
    trashExpiresAt: v.optional(v.number()),
    trashedBy: v.optional(v.string()),
    preTrashStatus: v.optional(v.union(v.literal('DRAFT'), v.literal('ARCHIVED'), v.literal('REVIEW'))),
  })
    .index('by_ownerId', ['ownerId'])
    .index('by_orgId', ['orgId'])
    .index('by_roomId', ['roomId'])
    .index('by_trashExpiresAt', ['trashExpiresAt']),

  projectCollaborators: defineTable({
    projectId: v.id('projects'),
    email: v.string(),
    userId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_email', ['email'])
    .index('by_userId', ['userId'])
    .index('by_projectId_and_email', ['projectId', 'email'])
    .index('by_projectId_and_userId', ['projectId', 'userId']),

  favorites: defineTable({
    userId: v.string(),
    projectId: v.id('projects'),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_projectId', ['projectId'])
    .index('by_userId_and_projectId', ['userId', 'projectId']),

  presence: defineTable({
    userId: v.string(),
    projectId: v.id('projects'),
    lastActive: v.number(),
  })
    .index('by_projectId', ['projectId'])
    .index('by_userId', ['userId'])
    .index('by_lastActive', ['lastActive'])
    .index('by_projectId_and_userId', ['projectId', 'userId']),

  taskRuns: defineTable({
    projectId: v.id('projects'),
    type: v.union(v.literal('design'), v.literal('spec')),
    status: v.union(
      v.literal('pending'),
      v.literal('running'),
      v.literal('completed'),
      v.literal('failed')
    ),
    prompt: v.optional(v.string()),
    initiatedByEmail: v.optional(v.string()),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
    usage: v.optional(
      v.object({
        promptTokens: v.number(),
        completionTokens: v.number(),
        totalTokens: v.number(),
      })
    ),
    result: v.optional(v.any()),
    error: v.optional(v.string()),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index('by_projectId', ['projectId'])
    .index('by_projectId_and_type', ['projectId', 'type'])
    .index('by_status', ['status']),

  specs: defineTable({
    projectId: v.id('projects'),
    taskRunId: v.optional(v.id('taskRuns')),
    title: v.string(),
    filePath: v.string(),
    status: v.union(v.literal('generating'), v.literal('ready'), v.literal('failed')),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  }).index('by_projectId', ['projectId']),

  notifications: defineTable({
    recipientEmail: v.string(),
    recipientUserId: v.optional(v.string()),
    type: v.union(
      v.literal('collaborator_invited'),
      v.literal('organization_invited'),
      v.literal('design_completed'),
      v.literal('spec_completed'),
      v.literal('ai_failed')
    ),
    title: v.string(),
    message: v.string(),
    projectId: v.optional(v.id('projects')),
    roomId: v.optional(v.string()),
    orgId: v.optional(v.string()),
    orgName: v.optional(v.string()),
    inviterName: v.optional(v.string()),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_recipientEmail_and_createdAt', ['recipientEmail', 'createdAt'])
    .index('by_recipientUserId_and_createdAt', ['recipientUserId', 'createdAt'])
    .index('by_recipientEmail_and_readAt', ['recipientEmail', 'readAt'])
    .index('by_recipientUserId_and_readAt', ['recipientUserId', 'readAt'])
    .index('by_projectId', ['projectId']),

  orgInvites: defineTable({
    orgId: v.string(),
    orgName: v.string(),
    email: v.string(),
    role: v.union(v.literal('org:admin'), v.literal('org:member')),
    token: v.string(),
    status: v.union(v.literal('pending'), v.literal('accepted'), v.literal('revoked')),
    invitedByUserId: v.string(),
    invitedByName: v.optional(v.string()),
    recipientUserId: v.optional(v.string()),
    acceptedByUserId: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_orgId_and_status', ['orgId', 'status'])
    .index('by_orgId_and_email', ['orgId', 'email'])
    .index('by_email_and_status', ['email', 'status'])
    .index('by_recipientUserId_and_status', ['recipientUserId', 'status'])
    .index('by_token', ['token']),

  templates: defineTable({
    slug: v.string(),
    name: v.string(),
    category: v.string(),
    description: v.string(),
    useCase: v.string(),
    tags: v.array(v.string()),
    complexity: templateComplexityValidator,
    featured: v.optional(v.boolean()),
    order: v.optional(v.number()),
    nodeCount: v.number(),
    edgeCount: v.number(),
    nodes: v.array(templateNodeValidator),
    edges: v.array(templateEdgeValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_category', ['category'])
    .index('by_order', ['order']),

  aiModels: defineTable({
    modelId: v.string(),
    name: v.string(),
    tag: v.string(),
    tier: v.union(v.literal('smart'), v.literal('fast'), v.literal('spec')),
    supportsTools: v.boolean(),
    supportsThinking: v.boolean(),
    isDefault: v.optional(v.boolean()),
    active: v.boolean(),
    priority: v.number(),
    lastVerifiedAt: v.number(),
    lastError: v.optional(v.string()),
  })
    .index('by_modelId', ['modelId'])
    .index('by_active_and_priority', ['active', 'priority']),

  accountPlans: defineTable({
    scopeKey: v.string(),
    plan: v.union(v.literal('starter'), v.literal('pro'), v.literal('team')),
    updatedAt: v.number(),
    note: v.optional(v.string()),
  }).index('by_scopeKey', ['scopeKey']),

  usageQuotas: defineTable({
    scopeKey: v.string(),
    dayKey: v.string(),
    designRuns: v.number(),
    specRuns: v.number(),
    tokensUsed: v.number(),
    neuronsEstimated: v.number(),
    lastRequestAt: v.number(),
  }).index('by_scopeKey_and_dayKey', ['scopeKey', 'dayKey']),

  waitlist: defineTable({
    email: v.string(),
    userId: v.optional(v.string()),
    planInterest: v.union(v.literal('pro'), v.literal('team'), v.literal('general')),
    source: v.string(),
    note: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_email', ['email'])
    .index('by_createdAt', ['createdAt']),

  feedback: defineTable({
    userId: v.optional(v.string()),
    email: v.optional(v.string()),
    category: v.union(v.literal('bug'), v.literal('feature'), v.literal('general')),
    message: v.string(),
    pagePath: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_createdAt', ['createdAt'])
    .index('by_userId', ['userId']),
})
