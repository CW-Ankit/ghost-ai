import { v } from 'convex/values'
import { internalMutation, query } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { templatePayloadValidator } from './lib/templateValidators'

function formatTemplateDoc(doc: Doc<'templates'>) {
  return {
    ...doc,
    id: doc.slug,
  }
}

export const list = query({
  args: {
    category: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const bound = Math.min(Math.max(args.limit ?? 100, 1), 100)
    const category = args.category?.trim()

    const docs =
      category && category !== 'All'
        ? await ctx.db
            .query('templates')
            .withIndex('by_category', (q) => q.eq('category', category))
            .take(bound)
        : await ctx.db.query('templates').withIndex('by_order').take(bound)

    return docs
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name))
      .map(formatTemplateDoc)
  },
})

export const getBySlug = query({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const slug = args.slug.trim()
    if (!slug) {
      return null
    }

    const doc = await ctx.db
      .query('templates')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()

    return doc ? formatTemplateDoc(doc) : null
  },
})

export const upsertBatch = internalMutation({
  args: {
    templates: v.array(templatePayloadValidator),
    pruneMissing: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    let inserted = 0
    let updated = 0
    let deleted = 0

    const incomingSlugs = new Set<string>()

    for (const [index, tpl] of args.templates.entries()) {
      const slug = tpl.slug.trim()
      incomingSlugs.add(slug)

      const existing = await ctx.db
        .query('templates')
        .withIndex('by_slug', (q) => q.eq('slug', slug))
        .unique()

      const record = {
        slug,
        name: tpl.name.trim(),
        category: tpl.category.trim(),
        description: tpl.description.trim(),
        useCase: tpl.useCase.trim(),
        tags: tpl.tags,
        complexity: tpl.complexity,
        featured: Boolean(tpl.featured),
        order: tpl.order ?? index + 1,
        nodeCount: tpl.nodes.length,
        edgeCount: tpl.edges.length,
        nodes: tpl.nodes,
        edges: tpl.edges,
        updatedAt: now,
      }

      if (existing) {
        await ctx.db.patch(existing._id, record)
        updated += 1
      } else {
        await ctx.db.insert('templates', {
          ...record,
          createdAt: now,
        })
        inserted += 1
      }
    }

    if (args.pruneMissing) {
      const PRUNE_PAGE_SIZE = 200
      let cursor: string | null = null
      for (;;) {
        const page = await ctx.db.query('templates').paginate({ numItems: PRUNE_PAGE_SIZE, cursor })
        for (const doc of page.page) {
          if (!incomingSlugs.has(doc.slug)) {
            await ctx.db.delete(doc._id)
            deleted += 1
          }
        }
        if (page.isDone) break
        cursor = page.continueCursor
      }
    }

    return {
      inserted,
      updated,
      deleted,
      total: args.templates.length,
    }
  },
})
