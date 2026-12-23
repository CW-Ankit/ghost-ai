// @vitest-environment edge-runtime
import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

type GlobMeta = {
  glob: (patterns: string[]) => Record<string, () => Promise<unknown>>
}

const modules = (import.meta as unknown as GlobMeta).glob(['./**/*.ts', '!./**/*.test.ts'])

const OWNER_IDENTITY = {
  tokenIdentifier: 'clerk|owner-spec-1',
  subject: 'owner-spec-1',
  email: 'owner@example.com',
  name: 'Owner User',
}

const STRANGER_IDENTITY = {
  tokenIdentifier: 'clerk|stranger-spec-2',
  subject: 'stranger-spec-2',
  email: 'stranger@example.com',
  name: 'Stranger User',
}

describe('convex/specs getShareableById', () => {
  it('enforces private vs public VIEW_ONLY access for standalone spec links', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asStranger = t.withIdentity(STRANGER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, {
      roomId: 'room-share-spec',
      name: 'Payment Architecture',
    })

    const specId = await t.run(async (ctx) =>
      ctx.db.insert('specs', {
        projectId,
        title: 'Payment Spec v1',
        filePath: 'data:text/markdown;charset=utf-8,%23%20Payments',
        status: 'ready',
        createdAt: Date.now(),
      })
    )

    // Private project: owner can read, stranger and anonymous cannot
    const ownerView = await asOwner.query(api.specs.getShareableById, { specId })
    expect(ownerView?.title).toBe('Payment Spec v1')
    expect(ownerView?.projectName).toBe('Payment Architecture')
    expect(ownerView?.publicAccess).toBe('PRIVATE')
    expect(ownerView?.isReadOnly).toBe(false)

    expect(await asStranger.query(api.specs.getShareableById, { specId })).toBeNull()
    expect(await t.query(api.specs.getShareableById, { specId })).toBeNull()

    // Public VIEW_ONLY project: anyone can read in read-only mode
    await asOwner.mutation(api.projects.setPublicAccess, {
      projectId,
      publicAccess: 'VIEW_ONLY',
    })

    const anonView = await t.query(api.specs.getShareableById, { specId })
    expect(anonView?.title).toBe('Payment Spec v1')
    expect(anonView?.publicAccess).toBe('VIEW_ONLY')
    expect(anonView?.isReadOnly).toBe(true)
  })
})
