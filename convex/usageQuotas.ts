import { v } from 'convex/values'
import { internalMutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import { extractOrgContext } from './lib/access'
import {
  ESTIMATED_NEURONS_PER_RUN,
  GLOBAL_FREE_NEURON_BUDGET,
  GLOBAL_FREE_SCOPE_KEY,
  formatTokenBudget,
  getAccountScopeKey,
  getNextUtcMidnightIso,
  getPlanConfig,
  getUtcDayKey,
  resolvePlanId,
  type PlanId,
} from './lib/plans'

export async function getPlanForScope(ctx: QueryCtx | MutationCtx, scopeKey: string): Promise<PlanId> {
  const row = await ctx.db
    .query('accountPlans')
    .withIndex('by_scopeKey', (q) => q.eq('scopeKey', scopeKey))
    .unique()
  return resolvePlanId(row?.plan)
}

async function getDailyQuotaRow(ctx: QueryCtx | MutationCtx, scopeKey: string, dayKey: string) {
  return await ctx.db
    .query('usageQuotas')
    .withIndex('by_scopeKey_and_dayKey', (q) => q.eq('scopeKey', scopeKey).eq('dayKey', dayKey))
    .unique()
}

export const getMyQuota = query({
  args: {
    dayKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null

    const { orgId } = extractOrgContext(identity)
    const scopeKey = getAccountScopeKey(identity.tokenIdentifier, orgId)
    const nowMs = Date.now()
    const resolvedDayKey = args.dayKey && /^\d{4}-\d{2}-\d{2}$/.test(args.dayKey)
      ? args.dayKey
      : getUtcDayKey(nowMs)

    const [plan, quotaRow, globalRow] = await Promise.all([
      getPlanForScope(ctx, scopeKey),
      getDailyQuotaRow(ctx, scopeKey, resolvedDayKey),
      getDailyQuotaRow(ctx, GLOBAL_FREE_SCOPE_KEY, resolvedDayKey),
    ])

    const config = getPlanConfig(plan)
    const globalNeuronsUsed = globalRow?.neuronsEstimated ?? 0
    const globalFreeExhausted =
      !config.bypassGlobalFreeBudget && globalNeuronsUsed >= GLOBAL_FREE_NEURON_BUDGET

    return {
      plan,
      scopeKey,
      dayKey: resolvedDayKey,
      resetAtIso: getNextUtcMidnightIso(nowMs),
      limits: {
        maxProjects: config.maxProjects,
        maxDesignRunsPerDay: config.maxDesignRunsPerDay,
        maxSpecRunsPerDay: config.maxSpecRunsPerDay,
        maxTokensPerDay: config.maxTokensPerDay,
        cooldownMs: config.cooldownMs,
        allowedTiers: [...config.allowedTiers],
        maxPromptChars: config.maxPromptChars,
        maxCanvasNodesForAi: config.maxCanvasNodesForAi,
        maxToolRounds: config.maxToolRounds,
        trashRetentionDays: config.trashRetentionDays,
      },
      usage: {
        designRuns: quotaRow?.designRuns ?? 0,
        specRuns: quotaRow?.specRuns ?? 0,
        tokensUsed: quotaRow?.tokensUsed ?? 0,
        lastRequestAt: quotaRow?.lastRequestAt ?? 0,
      },
      globalFreeExhausted,
    }
  },
})

export const setAccountPlan = internalMutation({
  args: {
    scopeKey: v.string(),
    plan: v.union(v.literal('starter'), v.literal('pro'), v.literal('team')),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('accountPlans')
      .withIndex('by_scopeKey', (q) => q.eq('scopeKey', args.scopeKey))
      .unique()

    const now = Date.now()
    if (existing) {
      await ctx.db.patch(existing._id, {
        plan: args.plan,
        updatedAt: now,
        ...(args.note !== undefined ? { note: args.note } : {}),
      })
      return existing._id
    }

    return await ctx.db.insert('accountPlans', {
      scopeKey: args.scopeKey,
      plan: args.plan,
      updatedAt: now,
      ...(args.note !== undefined ? { note: args.note } : {}),
    })
  },
})

export const reserveAiRun = internalMutation({
  args: {
    scopeKey: v.string(),
    kind: v.union(v.literal('design'), v.literal('spec')),
    promptLength: v.number(),
    canvasNodeCount: v.number(),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    const dayKey = getUtcDayKey(now)
    const plan = await getPlanForScope(ctx, args.scopeKey)
    const config = getPlanConfig(plan)
    const estimatedNeurons = ESTIMATED_NEURONS_PER_RUN[args.kind]

    if (args.promptLength > config.maxPromptChars) {
      return {
        ok: false as const,
        reason: 'prompt_too_long' as const,
        plan,
        message: `Prompt exceeds the ${config.name} plan limit of ${config.maxPromptChars} characters. Shorten your prompt or upgrade to continue.`,
      }
    }

    if (args.canvasNodeCount > config.maxCanvasNodesForAi) {
      return {
        ok: false as const,
        reason: 'canvas_too_large' as const,
        plan,
        message: `This canvas has ${args.canvasNodeCount} nodes, above the ${config.name} plan AI limit of ${config.maxCanvasNodesForAi} nodes. Upgrade your plan to analyze larger graphs.`,
      }
    }

    const quotaRow = await getDailyQuotaRow(ctx, args.scopeKey, dayKey)
    const designRuns = quotaRow?.designRuns ?? 0
    const specRuns = quotaRow?.specRuns ?? 0
    const tokensUsed = quotaRow?.tokensUsed ?? 0
    const neuronsEstimated = quotaRow?.neuronsEstimated ?? 0
    const lastRequestAt = quotaRow?.lastRequestAt ?? 0

    const elapsedMs = now - lastRequestAt
    if (lastRequestAt > 0 && elapsedMs < config.cooldownMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((config.cooldownMs - elapsedMs) / 1000))
      return {
        ok: false as const,
        reason: 'cooldown' as const,
        plan,
        retryAfterSeconds,
        message: `Please wait ${retryAfterSeconds}s before running AI again on the ${config.name} plan.`,
      }
    }

    if (args.kind === 'design' && designRuns >= config.maxDesignRunsPerDay) {
      return {
        ok: false as const,
        reason: 'daily_design_limit' as const,
        plan,
        message: `Daily AI design limit reached (${designRuns}/${config.maxDesignRunsPerDay} on ${config.name}). Resets at 00:00 UTC. Upgrade for higher limits.`,
      }
    }

    if (args.kind === 'spec' && specRuns >= config.maxSpecRunsPerDay) {
      return {
        ok: false as const,
        reason: 'daily_spec_limit' as const,
        plan,
        message: `Daily spec generation limit reached (${specRuns}/${config.maxSpecRunsPerDay} on ${config.name}). Resets at 00:00 UTC. Upgrade for higher limits.`,
      }
    }

    if (tokensUsed >= config.maxTokensPerDay) {
      return {
        ok: false as const,
        reason: 'daily_token_limit' as const,
        plan,
        message: `Daily token budget reached (${formatTokenBudget(tokensUsed)}/${formatTokenBudget(config.maxTokensPerDay)} on ${config.name}). Resets at 00:00 UTC. Upgrade for higher limits.`,
      }
    }

    let globalRow = null
    if (!config.bypassGlobalFreeBudget) {
      globalRow = await getDailyQuotaRow(ctx, GLOBAL_FREE_SCOPE_KEY, dayKey)
      const globalNeurons = globalRow?.neuronsEstimated ?? 0
      if (globalNeurons + estimatedNeurons > GLOBAL_FREE_NEURON_BUDGET) {
        return {
          ok: false as const,
          reason: 'global_free_budget_exhausted' as const,
          plan,
          message:
            'Daily free AI capacity has been reached for today. Resets at 00:00 UTC. Upgrade to Pro for uninterrupted AI access.',
        }
      }
    }

    const nextDesignRuns = args.kind === 'design' ? designRuns + 1 : designRuns
    const nextSpecRuns = args.kind === 'spec' ? specRuns + 1 : specRuns

    if (quotaRow) {
      await ctx.db.patch(quotaRow._id, {
        designRuns: nextDesignRuns,
        specRuns: nextSpecRuns,
        neuronsEstimated: neuronsEstimated + estimatedNeurons,
        lastRequestAt: now,
      })
    } else {
      await ctx.db.insert('usageQuotas', {
        scopeKey: args.scopeKey,
        dayKey,
        designRuns: nextDesignRuns,
        specRuns: nextSpecRuns,
        tokensUsed: 0,
        neuronsEstimated: estimatedNeurons,
        lastRequestAt: now,
      })
    }

    if (!config.bypassGlobalFreeBudget) {
      if (globalRow) {
        await ctx.db.patch(globalRow._id, {
          designRuns: globalRow.designRuns + (args.kind === 'design' ? 1 : 0),
          specRuns: globalRow.specRuns + (args.kind === 'spec' ? 1 : 0),
          neuronsEstimated: globalRow.neuronsEstimated + estimatedNeurons,
          lastRequestAt: now,
        })
      } else {
        await ctx.db.insert('usageQuotas', {
          scopeKey: GLOBAL_FREE_SCOPE_KEY,
          dayKey,
          designRuns: args.kind === 'design' ? 1 : 0,
          specRuns: args.kind === 'spec' ? 1 : 0,
          tokensUsed: 0,
          neuronsEstimated: estimatedNeurons,
          lastRequestAt: now,
        })
      }
    }

    return {
      ok: true as const,
      plan,
      dayKey,
      reservedNeurons: estimatedNeurons,
      allowedTiers: [...config.allowedTiers],
      maxToolRounds: config.maxToolRounds,
      bypassGlobalFreeBudget: config.bypassGlobalFreeBudget,
    }
  },
})

export const finalizeAiRun = internalMutation({
  args: {
    scopeKey: v.string(),
    dayKey: v.string(),
    kind: v.union(v.literal('design'), v.literal('spec')),
    reservedNeurons: v.number(),
    actualTokens: v.number(),
    actualNeurons: v.number(),
    bypassGlobalFreeBudget: v.boolean(),
    succeeded: v.boolean(),
  },
  handler: async (ctx, args) => {
    const quotaRow = await getDailyQuotaRow(ctx, args.scopeKey, args.dayKey)
    const neuronDelta = args.succeeded
      ? args.actualNeurons - args.reservedNeurons
      : -args.reservedNeurons

    if (quotaRow) {
      await ctx.db.patch(quotaRow._id, {
        designRuns: Math.max(
          0,
          quotaRow.designRuns - (!args.succeeded && args.kind === 'design' ? 1 : 0)
        ),
        specRuns: Math.max(
          0,
          quotaRow.specRuns - (!args.succeeded && args.kind === 'spec' ? 1 : 0)
        ),
        tokensUsed: quotaRow.tokensUsed + (args.succeeded ? Math.max(0, args.actualTokens) : 0),
        neuronsEstimated: Math.max(0, quotaRow.neuronsEstimated + neuronDelta),
      })
    }

    if (!args.bypassGlobalFreeBudget) {
      const globalRow = await getDailyQuotaRow(ctx, GLOBAL_FREE_SCOPE_KEY, args.dayKey)
      if (globalRow) {
        await ctx.db.patch(globalRow._id, {
          designRuns: Math.max(
            0,
            globalRow.designRuns - (!args.succeeded && args.kind === 'design' ? 1 : 0)
          ),
          specRuns: Math.max(
            0,
            globalRow.specRuns - (!args.succeeded && args.kind === 'spec' ? 1 : 0)
          ),
          tokensUsed: globalRow.tokensUsed + (args.succeeded ? Math.max(0, args.actualTokens) : 0),
          neuronsEstimated: Math.max(0, globalRow.neuronsEstimated + neuronDelta),
        })
      }
    }
  },
})
