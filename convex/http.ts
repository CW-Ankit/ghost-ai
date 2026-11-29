import { httpRouter } from 'convex/server'
import { httpAction } from './_generated/server'
import { internal } from './_generated/api'

const http = httpRouter()

http.route({
  path: '/api/templates/sync',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    const configuredSecret = process.env.CONVEX_INTERNAL_SECRET
    const headerSecret = req.headers.get('x-internal-secret')

    if (!configuredSecret || !headerSecret || headerSecret !== configuredSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    let body: { templates?: unknown; pruneMissing?: unknown }
    try {
      body = (await req.json()) as { templates?: unknown; pruneMissing?: unknown }
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!Array.isArray(body.templates)) {
      return new Response(JSON.stringify({ error: 'templates must be an array' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      const result = await ctx.runMutation(internal.templates.upsertBatch, {
        templates: body.templates,
        pruneMissing: Boolean(body.pruneMissing),
      })

      return new Response(JSON.stringify({ ok: true, ...result }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to sync templates'
      return new Response(JSON.stringify({ error: message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }),
})

export default http
