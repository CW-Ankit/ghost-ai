import { v, ConvexError } from 'convex/values'
import { action } from './_generated/server'
import { internal } from './_generated/api'
import { Id } from './_generated/dataModel'
import {
  createNvidiaNimLlmAdapter,
  runDesignPipeline,
  runSpecPipeline,
  type SpecUploadPort,
} from './model/aiPipeline'
import type { NimModelSpec } from './model/nimCatalog'

/**
 * Canonical origin of the Next.js app that owns /api/specs/upload (B1).
 * Configured server-side in the Convex env so a client can never influence
 * where the internal secret is sent:
 *   npx convex env set NEXT_PUBLIC_APP_URL https://app.example.com
 */
function resolveUploadOrigin(): string | null {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim()
  if (!configured) return null
  try {
    const url = new URL(configured)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null
  } catch {
    return null
  }
}

function getNvidiaNimAdapter(activeModels: readonly NimModelSpec[]) {
  const apiKey = (process.env.NVIDIA_API_KEY || '').trim()
  return apiKey ? createNvidiaNimLlmAdapter(apiKey, fetch, activeModels) : null
}

function createSpecUploadAdapter(projectId: Id<'projects'>): SpecUploadPort | null {
  const uploadOrigin = resolveUploadOrigin()
  if (!uploadOrigin) return null

  return async ({ specId, content }) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (process.env.CONVEX_INTERNAL_SECRET) {
      headers['x-internal-secret'] = process.env.CONVEX_INTERNAL_SECRET
    }

    const uploadResponse = await fetch(`${uploadOrigin}/api/specs/upload`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ projectId, specId, content }),
    })

    if (!uploadResponse.ok) return null
    const { blobUrl } = (await uploadResponse.json()) as { blobUrl?: string }
    return blobUrl || null
  }
}

export const generateDesign = action({
  args: {
    projectId: v.id('projects'),
    prompt: v.string(),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
    currentNodes: v.optional(v.array(v.any())),
    currentEdges: v.optional(v.array(v.any())),
    selectedNodeIds: v.optional(v.array(v.string())),
    selectedEdgeIds: v.optional(v.array(v.string())),
    viewportCenter: v.optional(v.object({ x: v.number(), y: v.number() })),
    history: v.optional(
      v.array(
        v.object({
          role: v.union(v.literal('user'), v.literal('assistant')),
          content: v.string(),
        })
      )
    ),
  },
  handler: async (ctx, args) => {
    const cleanPrompt = args.prompt.trim()
    if (!cleanPrompt) {
      throw new ConvexError('Prompt cannot be empty')
    }

    const [access, identity, activeModels] = await Promise.all([
      ctx.runQuery(internal.projects.verifyMemberAccess, {
        projectId: args.projectId,
      }),
      ctx.auth.getUserIdentity(),
      ctx.runQuery(internal.aiModels.getActiveModelsInternal, {}) as Promise<NimModelSpec[]>,
    ])
    if (!access.ok) {
      throw new ConvexError(access.error)
    }

    const taskRunId: Id<'taskRuns'> = await ctx.runMutation(internal.taskRuns.insertTaskRun, {
      projectId: args.projectId,
      type: 'design',
      status: 'running',
      prompt: cleanPrompt,
      initiatedByEmail: identity?.email,
      model: args.model,
      effort: args.effort,
    })

    try {
      const resultPayload = await runDesignPipeline(
        {
          prompt: cleanPrompt,
          model: args.model,
          effort: args.effort,
          currentNodes: args.currentNodes,
          currentEdges: args.currentEdges,
          selectedNodeIds: args.selectedNodeIds,
          selectedEdgeIds: args.selectedEdgeIds,
          viewportCenter: args.viewportCenter,
          history: args.history,
        },
        {
          llm: getNvidiaNimAdapter(activeModels),
          activeModels,
        }
      )

      // Persist lightweight summary metadata in taskRuns rather than full graph payloads.
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'completed',
        model: resultPayload.model,
        ...(resultPayload.usage ? { usage: resultPayload.usage } : {}),
        result: {
          summary: resultPayload.summary,
          nodeCount: resultPayload.nodes?.length ?? 0,
          edgeCount: resultPayload.edges?.length ?? 0,
          steps: resultPayload.steps,
        },
      })

      return { taskRunId, ...resultPayload }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error during design generation'
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'failed',
        error: errorMessage,
      })
      throw error
    }
  },
})

export const generateSpec = action({
  args: {
    projectId: v.id('projects'),
    nodes: v.array(v.any()),
    edges: v.array(v.any()),
    instructions: v.optional(v.string()),
    template: v.optional(v.string()),
    // Deprecated and ignored: kept accepted for backward compatibility with
    // existing clients. The upload base is resolved server-side (B1).
    siteUrl: v.optional(v.string()),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!args.nodes || args.nodes.length === 0) {
      throw new ConvexError('Canvas must contain at least one node to generate a specification')
    }

    const [access, identity, activeModels] = await Promise.all([
      ctx.runQuery(internal.projects.verifyMemberAccess, {
        projectId: args.projectId,
      }),
      ctx.auth.getUserIdentity(),
      ctx.runQuery(internal.aiModels.getActiveModelsInternal, {}) as Promise<NimModelSpec[]>,
    ])
    if (!access.ok) {
      throw new ConvexError(access.error)
    }

    const cleanInstructions = args.instructions?.trim() || undefined
    const cleanTemplate = args.template?.trim() || undefined

    const taskRunId: Id<'taskRuns'> = await ctx.runMutation(internal.taskRuns.insertTaskRun, {
      projectId: args.projectId,
      type: 'spec',
      status: 'running',
      prompt: cleanInstructions || cleanTemplate || 'Generate technical specification from canvas graph',
      initiatedByEmail: identity?.email,
      model: args.model,
      effort: args.effort,
    })

    try {
      const specResult = await runSpecPipeline(
        {
          nodes: args.nodes,
          edges: args.edges,
          instructions: cleanInstructions,
          template: cleanTemplate,
          model: args.model,
          effort: args.effort,
        },
        {
          llm: getNvidiaNimAdapter(activeModels),
          uploadSpec: createSpecUploadAdapter(args.projectId),
          activeModels,
        }
      )

      const specDocId: Id<'specs'> = await ctx.runMutation(internal.taskRuns.insertSpec, {
        projectId: args.projectId,
        taskRunId,
        title: specResult.title,
        filePath: specResult.filePath,
      })

      // Persist lightweight metadata in taskRuns; the full Markdown lives in Blob storage.
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'completed',
        model: specResult.model,
        ...(specResult.usage ? { usage: specResult.usage } : {}),
        result: {
          specId: specDocId,
          clientSpecId: specResult.clientSpecId,
          title: specResult.title,
          filePath: specResult.filePath,
          markdownLength: specResult.markdown.length,
        },
      })

      return {
        taskRunId,
        specId: specDocId,
        title: specResult.title,
        filePath: specResult.filePath,
        markdown: specResult.markdown,
        model: specResult.model,
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error during spec generation'
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'failed',
        error: errorMessage,
      })
      throw error
    }
  },
})
