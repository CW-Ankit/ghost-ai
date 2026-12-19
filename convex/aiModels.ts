import { v } from 'convex/values'
import { internalAction, internalMutation, internalQuery, query } from './_generated/server'
import { internal } from './_generated/api'
import {
  CURATED_CLOUDFLARE_MODELS,
  fetchAvailableCloudflareModelIds,
  probeCloudflareToolEndpoint,
  selectCloudflareCandidates,
  type CloudflareModelSpec,
  type VerifiedCloudflareModel,
} from './model/cloudflareCatalog'

const verifiedModelValidator = v.object({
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

function mapFallbackCatalog(): CloudflareModelSpec[] {
  return [...CURATED_CLOUDFLARE_MODELS].sort((a, b) => a.priority - b.priority)
}

export const getActiveModelsInternal = internalQuery({
  args: {},
  handler: async (ctx): Promise<CloudflareModelSpec[]> => {
    const rows = await ctx.db
      .query('aiModels')
      .withIndex('by_active_and_priority', (q) => q.eq('active', true))
      .take(50)

    if (rows.length === 0) {
      return mapFallbackCatalog()
    }

    return rows.map((row) => ({
      modelId: row.modelId,
      name: row.name,
      tag: row.tag,
      tier: row.tier,
      supportsTools: row.supportsTools,
      supportsThinking: row.supportsThinking,
      ...(row.isDefault !== undefined ? { isDefault: row.isDefault } : {}),
      priority: row.priority,
    }))
  },
})

export const listActiveModels = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('aiModels')
      .withIndex('by_active_and_priority', (q) => q.eq('active', true))
      .take(50)

    if (rows.length === 0) {
      return mapFallbackCatalog().map((model) => ({
        ...model,
        active: true,
        lastVerifiedAt: 0,
      }))
    }

    return rows.map((row) => ({
      modelId: row.modelId,
      name: row.name,
      tag: row.tag,
      tier: row.tier,
      supportsTools: row.supportsTools,
      supportsThinking: row.supportsThinking,
      isDefault: row.isDefault ?? false,
      active: row.active,
      priority: row.priority,
      lastVerifiedAt: row.lastVerifiedAt,
    }))
  },
})

export const upsertCatalog = internalMutation({
  args: {
    models: v.array(verifiedModelValidator),
    syncedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const verifiedIds = new Set(args.models.map((m) => m.modelId))
    const hasActiveModel = args.models.some((m) => m.active)

    for (const model of args.models) {
      const existing = await ctx.db
        .query('aiModels')
        .withIndex('by_modelId', (q) => q.eq('modelId', model.modelId))
        .unique()

      if (existing) {
        await ctx.db.patch(existing._id, {
          name: model.name,
          tag: model.tag,
          tier: model.tier,
          supportsTools: model.supportsTools,
          supportsThinking: model.supportsThinking,
          isDefault: model.isDefault,
          active: model.active,
          priority: model.priority,
          lastVerifiedAt: model.lastVerifiedAt,
          lastError: model.lastError,
        })
      } else {
        await ctx.db.insert('aiModels', model)
      }
    }

    // Only deactivate unverified previously active rows if at least one model
    // verified cleanly, preventing transient network issues from emptying the catalog.
    if (hasActiveModel) {
      const currentlyActive = await ctx.db
        .query('aiModels')
        .withIndex('by_active_and_priority', (q) => q.eq('active', true))
        .take(100)

      for (const row of currentlyActive) {
        if (!verifiedIds.has(row.modelId)) {
          await ctx.db.patch(row._id, {
            active: false,
            lastVerifiedAt: args.syncedAt,
            lastError: 'Not present in latest daily free-endpoint sync',
          })
        }
      }
    }

    return {
      total: args.models.length,
      active: args.models.filter((m) => m.active).length,
    }
  },
})

/**
 * Daily Cloudflare Workers AI catalog sync: fetches Text Generation models
 * from the account catalog, filters to curated tool-calling and spec-writing
 * LLMs, probes each endpoint for active tool support, and persists verified
 * results in `aiModels`.
 */
export const syncFreeModels = internalAction({
  args: {},
  handler: async (ctx): Promise<{ synced: number; active: number; skipped?: boolean }> => {
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim()
    const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim()
    if (!accountId || !apiToken) {
      return { synced: 0, active: 0, skipped: true }
    }

    const syncedAt = Date.now()
    const rawIds = await fetchAvailableCloudflareModelIds(accountId, apiToken)
    const candidates = selectCloudflareCandidates(rawIds)
    if (candidates.length === 0) {
      return { synced: 0, active: 0 }
    }

    const verified: VerifiedCloudflareModel[] = await Promise.all(
      candidates.map((candidate) =>
        probeCloudflareToolEndpoint(accountId, apiToken, candidate, fetch, syncedAt)
      )
    )

    const stats: { total: number; active: number } = await ctx.runMutation(
      internal.aiModels.upsertCatalog,
      {
        models: verified,
        syncedAt,
      }
    )

    return { synced: stats.total, active: stats.active }
  },
})
