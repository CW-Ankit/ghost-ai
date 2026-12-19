export type PlanId = 'starter' | 'pro' | 'team'
export type PlanModelTier = 'fast' | 'smart' | 'spec'

export interface PlanConfig {
  id: PlanId
  name: string
  tagline: string
  priceUsdPerMonth: number
  /** Maximum active (non-trashed) projects. `null` means unlimited. */
  maxProjects: number | null
  maxDesignRunsPerDay: number
  maxSpecRunsPerDay: number
  maxTokensPerDay: number
  cooldownMs: number
  allowedTiers: readonly PlanModelTier[]
  maxPromptChars: number
  maxCanvasNodesForAi: number
  maxToolRounds: number
  trashRetentionDays: number
  /** Paid tiers bypass the shared Cloudflare Workers AI free-tier circuit breaker. */
  bypassGlobalFreeBudget: boolean
}

/**
 * Shared daily free-tier circuit breaker for Cloudflare Workers AI (10,000 free
 * Neurons/day account-wide). Reserves a 1,500 Neuron safety buffer so free users
 * cannot exhaust the entire account allocation.
 */
export const CLOUDFLARE_FREE_NEURONS_PER_DAY = 10_000
export const GLOBAL_FREE_NEURON_BUDGET = 8_500
export const GLOBAL_FREE_SCOPE_KEY = 'global:free'

export const ESTIMATED_NEURONS_PER_RUN: Record<'design' | 'spec', number> = {
  design: 120,
  spec: 180,
}

export const PLAN_CONFIGS: Record<PlanId, PlanConfig> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    tagline: 'For individuals',
    priceUsdPerMonth: 0,
    maxProjects: 3,
    maxDesignRunsPerDay: 3,
    maxSpecRunsPerDay: 1,
    maxTokensPerDay: 30_000,
    cooldownMs: 30_000,
    allowedTiers: ['fast'],
    maxPromptChars: 1_000,
    maxCanvasNodesForAi: 25,
    maxToolRounds: 1,
    trashRetentionDays: 7,
    bypassGlobalFreeBudget: false,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'For growing teams',
    priceUsdPerMonth: 19,
    maxProjects: null,
    maxDesignRunsPerDay: 100,
    maxSpecRunsPerDay: 25,
    maxTokensPerDay: 1_500_000,
    cooldownMs: 3_000,
    allowedTiers: ['fast', 'smart', 'spec'],
    maxPromptChars: 4_000,
    maxCanvasNodesForAi: 150,
    maxToolRounds: 3,
    trashRetentionDays: 30,
    bypassGlobalFreeBudget: true,
  },
  team: {
    id: 'team',
    name: 'Team',
    tagline: 'For organizations',
    priceUsdPerMonth: 49,
    maxProjects: null,
    maxDesignRunsPerDay: 500,
    maxSpecRunsPerDay: 100,
    maxTokensPerDay: 5_000_000,
    cooldownMs: 1_000,
    allowedTiers: ['fast', 'smart', 'spec'],
    maxPromptChars: 8_000,
    maxCanvasNodesForAi: 300,
    maxToolRounds: 3,
    trashRetentionDays: 90,
    bypassGlobalFreeBudget: true,
  },
}

export const PLAN_ORDER: readonly PlanId[] = ['starter', 'pro', 'team'] as const

export function resolvePlanId(raw?: string | null): PlanId {
  if (raw === 'pro' || raw === 'team') return raw
  return 'starter'
}

export function getPlanConfig(plan: PlanId): PlanConfig {
  return PLAN_CONFIGS[plan]
}

export function getAccountScopeKey(ownerId: string, orgId?: string | null): string {
  return orgId ? `org:${orgId}` : `user:${ownerId}`
}

export function getUtcDayKey(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10)
}

export function getNextUtcMidnightIso(nowMs: number = Date.now()): string {
  const date = new Date(nowMs)
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0, 0)
  return new Date(next).toISOString()
}

export function isTierAllowedForPlan(plan: PlanId, tier: PlanModelTier): boolean {
  return PLAN_CONFIGS[plan].allowedTiers.includes(tier)
}

/**
 * Estimates Cloudflare Workers AI Neurons consumed from token counts based on
 * tier compute cost (~$0.011 per 1,000 Neurons):
 * - fast (3B–8B): ~4.6 in / ~30.5 out Neurons per 1K tokens
 * - smart (17B–24B): ~32 in / ~55 out Neurons per 1K tokens
 * - spec (70B+): ~27 in / ~205 out Neurons per 1K tokens
 */
export function estimateNeuronsFromTokens(
  promptTokens: number,
  completionTokens: number,
  tier: PlanModelTier = 'fast'
): number {
  const safeIn = Math.max(0, promptTokens)
  const safeOut = Math.max(0, completionTokens)
  if (safeIn === 0 && safeOut === 0) return 0

  const rates =
    tier === 'spec'
      ? { inPer1k: 27, outPer1k: 205 }
      : tier === 'smart'
        ? { inPer1k: 32, outPer1k: 55 }
        : { inPer1k: 5, outPer1k: 31 }

  const raw = (safeIn / 1000) * rates.inPer1k + (safeOut / 1000) * rates.outPer1k
  return Math.max(1, Math.ceil(raw))
}

export function formatTokenBudget(tokens: number): string {
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000
    return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`
  }
  if (tokens >= 1_000) {
    const thousands = tokens / 1_000
    return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}K`
  }
  return String(tokens)
}
