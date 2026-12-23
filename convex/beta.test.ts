// @vitest-environment edge-runtime
import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

type GlobMeta = {
  glob: (patterns: string[]) => Record<string, () => Promise<unknown>>
}

const modules = (import.meta as unknown as GlobMeta).glob(['./**/*.ts', '!./**/*.test.ts'])

const USER_IDENTITY = {
  tokenIdentifier: 'clerk|user-1',
  subject: 'user-1',
  email: 'BetaUser@Example.com',
  name: 'Beta User',
}

describe('convex/beta', () => {
  it('validates and deduplicates waitlist sign-ups', async () => {
    const t = convexTest(schema, modules)

    await expect(
      t.mutation(api.beta.joinWaitlist, {
        email: 'not-an-email',
        planInterest: 'pro',
        source: 'pricing_pro',
      })
    ).rejects.toThrow(/valid email/i)

    const first = await t.mutation(api.beta.joinWaitlist, {
      email: 'Founder@Example.com',
      planInterest: 'pro',
      source: 'pricing_pro',
      note: 'Designing payments platform',
    })
    expect(first).toEqual({ ok: true, alreadyJoined: false })

    const asUser = t.withIdentity(USER_IDENTITY)
    const second = await asUser.mutation(api.beta.joinWaitlist, {
      email: 'founder@example.com',
      planInterest: 'team',
      source: 'ai_usage_ring',
    })
    expect(second).toEqual({ ok: true, alreadyJoined: true })

    const rows = await t.run(async (ctx) => await ctx.db.query('waitlist').collect())
    expect(rows).toHaveLength(1)
    expect(rows[0].email).toBe('founder@example.com')
    expect(rows[0].planInterest).toBe('team')
    expect(rows[0].source).toBe('ai_usage_ring')
    expect(rows[0].userId).toBe(USER_IDENTITY.tokenIdentifier)
    expect(rows[0].note).toBe('Designing payments platform')
  })

  it('stores authenticated and anonymous beta feedback with validation', async () => {
    const t = convexTest(schema, modules)

    await expect(
      t.mutation(api.beta.submitFeedback, {
        category: 'bug',
        message: 'hi',
      })
    ).rejects.toThrow(/at least 5 characters/i)

    await expect(
      t.mutation(api.beta.submitFeedback, {
        category: 'bug',
        message: 'Valid feedback message here',
        email: 'bad-email',
      })
    ).rejects.toThrow(/valid email/i)

    const anonResult = await t.mutation(api.beta.submitFeedback, {
      category: 'feature',
      message: 'Please add Mermaid diagram export.',
      pagePath: '/editor',
    })
    expect(anonResult.ok).toBe(true)

    const asUser = t.withIdentity(USER_IDENTITY)
    const authResult = await asUser.mutation(api.beta.submitFeedback, {
      category: 'bug',
      message: 'Connector handle snapped slightly off on zoom.',
      pagePath: '/editor/room-123',
    })
    expect(authResult.ok).toBe(true)

    const rows = await t.run(async (ctx) => await ctx.db.query('feedback').collect())
    expect(rows).toHaveLength(2)
    const authRow = rows.find((r) => r._id === authResult.id)
    expect(authRow?.userId).toBe(USER_IDENTITY.tokenIdentifier)
    expect(authRow?.email).toBe('betauser@example.com')
    expect(authRow?.category).toBe('bug')

    const anonRow = rows.find((r) => r._id === anonResult.id)
    expect(anonRow?.userId).toBeUndefined()
    expect(anonRow?.email).toBeUndefined()
  })
})
