import { ConvexError, v } from 'convex/values'
import { mutation } from './_generated/server'
import { isValidEmail, normalizeEmail } from './lib/claims'

const MAX_NOTE_CHARS = 500
const MAX_SOURCE_CHARS = 64
const MIN_FEEDBACK_CHARS = 5
const MAX_FEEDBACK_CHARS = 2000
const MAX_PATH_CHARS = 200
const MAX_USER_AGENT_CHARS = 300

export const joinWaitlist = mutation({
  args: {
    email: v.string(),
    planInterest: v.union(v.literal('pro'), v.literal('team'), v.literal('general')),
    source: v.string(),
    note: v.optional(v.string()),
  },
  returns: v.object({
    ok: v.literal(true),
    alreadyJoined: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email)
    if (!isValidEmail(email)) {
      throw new ConvexError('Enter a valid email address.')
    }

    const identity = await ctx.auth.getUserIdentity()
    const source = args.source.trim().slice(0, MAX_SOURCE_CHARS) || 'unknown'
    const note = args.note?.trim().slice(0, MAX_NOTE_CHARS) || undefined
    const now = Date.now()

    const existing = await ctx.db
      .query('waitlist')
      .withIndex('by_email', (q) => q.eq('email', email))
      .unique()

    if (existing) {
      await ctx.db.patch(existing._id, {
        planInterest: args.planInterest,
        source,
        ...(note !== undefined ? { note } : {}),
        ...(identity && !existing.userId ? { userId: identity.tokenIdentifier } : {}),
        updatedAt: now,
      })
      return { ok: true as const, alreadyJoined: true }
    }

    await ctx.db.insert('waitlist', {
      email,
      ...(identity ? { userId: identity.tokenIdentifier } : {}),
      planInterest: args.planInterest,
      source,
      ...(note !== undefined ? { note } : {}),
      createdAt: now,
      updatedAt: now,
    })

    return { ok: true as const, alreadyJoined: false }
  },
})

export const submitFeedback = mutation({
  args: {
    category: v.union(v.literal('bug'), v.literal('feature'), v.literal('general')),
    message: v.string(),
    email: v.optional(v.string()),
    pagePath: v.optional(v.string()),
    userAgent: v.optional(v.string()),
  },
  returns: v.object({
    ok: v.literal(true),
    id: v.id('feedback'),
  }),
  handler: async (ctx, args) => {
    const message = args.message.trim()
    if (message.length < MIN_FEEDBACK_CHARS) {
      throw new ConvexError(`Please share at least ${MIN_FEEDBACK_CHARS} characters.`)
    }
    if (message.length > MAX_FEEDBACK_CHARS) {
      throw new ConvexError(`Keep feedback under ${MAX_FEEDBACK_CHARS} characters.`)
    }

    const identity = await ctx.auth.getUserIdentity()
    let resolvedEmail: string | undefined
    if (args.email && args.email.trim()) {
      const normalized = normalizeEmail(args.email)
      if (!isValidEmail(normalized)) {
        throw new ConvexError('Enter a valid email address or leave it blank.')
      }
      resolvedEmail = normalized
    } else if (typeof identity?.email === 'string' && identity.email.trim()) {
      resolvedEmail = normalizeEmail(identity.email)
    }

    const pagePath = args.pagePath?.trim().slice(0, MAX_PATH_CHARS) || undefined
    const userAgent = args.userAgent?.trim().slice(0, MAX_USER_AGENT_CHARS) || undefined

    const id = await ctx.db.insert('feedback', {
      ...(identity ? { userId: identity.tokenIdentifier } : {}),
      ...(resolvedEmail ? { email: resolvedEmail } : {}),
      category: args.category,
      message,
      ...(pagePath !== undefined ? { pagePath } : {}),
      ...(userAgent !== undefined ? { userAgent } : {}),
      createdAt: Date.now(),
    })

    return { ok: true as const, id }
  },
})
