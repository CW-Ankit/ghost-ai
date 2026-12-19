import {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  CF_CANVAS_TOOLS,
  executeCanvasToolCall,
  getEffortConfig,
  serializeGraphCompact,
  type CanvasEdgeLike,
  type CanvasNodeLike,
  type CanvasToolStep,
} from './aiTools'
import {
  extractSpecTitle,
  generateOfflineArchitecture,
  generateOfflineSpecMarkdown,
} from './aiOffline'
import { resolveSpecTemplate } from '../lib/specTemplates'
import {
  CURATED_CLOUDFLARE_MODELS,
  getCloudflareAiBaseUrl,
  getCuratedModelSpec,
  pickModelForTier,
  type CloudflareModelSpec,
  type CloudflareModelTier,
} from './cloudflareCatalog'

const TIER_ALIASES: Record<string, CloudflareModelTier> = {
  smart: 'smart',
  'cf-smart': 'smart',
  fast: 'fast',
  'cf-fast': 'fast',
  spec: 'spec',
  'cf-spec': 'spec',
}

export function resolveCloudflareModel(
  requested?: string,
  activeModels?: readonly CloudflareModelSpec[],
  fallbackTier: CloudflareModelTier = 'smart'
): string {
  const pool =
    activeModels && activeModels.length > 0 ? activeModels : CURATED_CLOUDFLARE_MODELS

  if (requested) {
    const trimmed = requested.trim()
    if (pool.some((m) => m.modelId === trimmed)) {
      return trimmed
    }
    const tierAlias = TIER_ALIASES[trimmed]
    if (tierAlias) {
      return pickModelForTier(tierAlias, pool)
    }
  }

  return pickModelForTier(fallbackTier, pool)
}

export function isCloudflareFallbackStatus(error: unknown): boolean {
  const status = (error as { statusCode?: number } | null)?.statusCode
  if (
    status === 400 ||
    status === 401 ||
    status === 402 ||
    status === 403 ||
    status === 404 ||
    status === 429
  ) {
    return true
  }
  if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
    return true
  }
  const msg = error instanceof Error ? error.message : String(error)
  return (
    msg.includes('Ghost AI API error (400)') ||
    msg.includes('Ghost AI API error (401)') ||
    msg.includes('Ghost AI API error (402)') ||
    msg.includes('Ghost AI API error (403)') ||
    msg.includes('Ghost AI API error (404)') ||
    msg.includes('Ghost AI API error (429)') ||
    msg.includes('Cloudflare Workers AI API error (400)') ||
    msg.includes('Cloudflare Workers AI API error (401)') ||
    msg.includes('Cloudflare Workers AI API error (402)') ||
    msg.includes('Cloudflare Workers AI API error (403)') ||
    msg.includes('Cloudflare Workers AI API error (404)') ||
    msg.includes('Cloudflare Workers AI API error (429)') ||
    msg.toLowerCase().includes('aborted due to timeout')
  )
}

export interface LlmTokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

export interface LlmToolCall {
  id: string
  function: {
    name: string
    arguments: unknown
  }
}

export interface LlmChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: Array<{
    id: string
    type: 'function'
    function: {
      name: string
      arguments: string
    }
  }>
  tool_call_id?: string
  name?: string
}

export interface LlmToolDefinition {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

export interface LlmChatRequest {
  model: string
  messages: LlmChatMessage[]
  temperature?: number
  maxTokens?: number
  enableThinking?: boolean
  responseFormat?: { type: 'json_object' }
  tools?: readonly LlmToolDefinition[]
  toolChoice?: 'auto' | 'any' | 'required' | 'none'
}

export interface LlmChatResponse {
  content: string
  toolCalls: LlmToolCall[]
  usage?: LlmTokenUsage
}

export interface LlmChatPort {
  complete(request: LlmChatRequest): Promise<LlmChatResponse>
}

export type SpecUploadPort = (payload: {
  specId: string
  content: string
}) => Promise<string | null>

/**
 * Removes inline `<think>...</think>` reasoning blocks emitted by thinking
 * models so user-facing chat summaries and Markdown specs stay clean.
 */
export function stripThinkingTags(text: string): string {
  const withoutClosed = text.replace(/<think>[\s\S]*?<\/think>/gi, '')
  const openIdx = withoutClosed.toLowerCase().indexOf('<think>')
  const cleaned = openIdx >= 0 ? withoutClosed.slice(0, openIdx) : withoutClosed
  return cleaned.trim()
}

function parseUsage(rawUsage: unknown): LlmTokenUsage | undefined {
  if (rawUsage === null || typeof rawUsage !== 'object' || Array.isArray(rawUsage)) {
    return undefined
  }
  const record = rawUsage as Record<string, unknown>
  const promptTokens = typeof record.prompt_tokens === 'number' ? record.prompt_tokens : 0
  const completionTokens =
    typeof record.completion_tokens === 'number' ? record.completion_tokens : 0
  const totalTokens =
    typeof record.total_tokens === 'number'
      ? record.total_tokens
      : promptTokens + completionTokens
  if (promptTokens === 0 && completionTokens === 0 && totalTokens === 0) {
    return undefined
  }
  return { promptTokens, completionTokens, totalTokens }
}

function addUsage(acc: LlmTokenUsage | undefined, next: LlmTokenUsage | undefined): LlmTokenUsage | undefined {
  if (!next) return acc
  if (!acc) return { ...next }
  return {
    promptTokens: acc.promptTokens + next.promptTokens,
    completionTokens: acc.completionTokens + next.completionTokens,
    totalTokens: acc.totalTokens + next.totalTokens,
  }
}

/** Parses raw Cloudflare Workers AI OpenAI-compatible Chat Completions JSON into `LlmChatResponse`. */
export function parseCloudflareAiChatResponse(data: unknown): LlmChatResponse {
  const dataRecord =
    data !== null && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null
  const choices = Array.isArray(dataRecord?.choices) ? dataRecord.choices : []
  const choice =
    choices[0] !== null && typeof choices[0] === 'object' && !Array.isArray(choices[0])
      ? (choices[0] as Record<string, unknown>)
      : null
  const message =
    choice?.message !== null && typeof choice?.message === 'object'
      ? (choice.message as Record<string, unknown>)
      : null
  const finishReason = typeof choice?.finish_reason === 'string' ? choice.finish_reason : null

  if (finishReason === 'length') {
    throw new Error(
      'The AI response was cut off before completion (token limit reached). Try a lower effort level or a simpler request.'
    )
  }

  let rawContent = ''
  if (typeof message?.content === 'string') {
    rawContent = message.content
  } else if (Array.isArray(message?.content)) {
    rawContent = (message.content as unknown[])
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          const textVal = (part as { text?: unknown }).text
          return typeof textVal === 'string' ? textVal : ''
        }
        return ''
      })
      .join('')
  }
  const content = stripThinkingTags(rawContent)

  const rawToolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : []
  const toolCalls: LlmToolCall[] = []
  for (const raw of rawToolCalls) {
    if (raw === null || typeof raw !== 'object') continue
    const record = raw as Record<string, unknown>
    const fn =
      record.function !== null && typeof record.function === 'object'
        ? (record.function as Record<string, unknown>)
        : null
    const name = typeof fn?.name === 'string' ? fn.name : null
    if (!name) continue
    toolCalls.push({
      id: typeof record.id === 'string' ? record.id : `call-${toolCalls.length}`,
      function: { name, arguments: fn?.arguments },
    })
  }

  if (!content && toolCalls.length === 0) {
    throw new Error('Ghost AI returned an empty response')
  }

  const usage = parseUsage(dataRecord?.usage)
  return usage ? { content, toolCalls, usage } : { content, toolCalls }
}

function modelSupportsThinking(
  modelId: string,
  activeModels?: readonly CloudflareModelSpec[]
): boolean {
  const fromActive = activeModels?.find((m) => m.modelId === modelId)
  if (fromActive) return fromActive.supportsThinking
  return getCuratedModelSpec(modelId)?.supportsThinking ?? false
}

function isThinkingKwargsRejection(status: number, bodyText: string): boolean {
  if (status !== 400 && status !== 422) return false
  const lower = bodyText.toLowerCase()
  return (
    lower.includes('chat_template_kwargs') ||
    lower.includes('enable_thinking') ||
    lower.includes('extra_forbidden') ||
    lower.includes('extra inputs are not permitted')
  )
}

/** Creates a production Cloudflare Workers AI HTTP adapter implementing `LlmChatPort`. */
export function createCloudflareAiLlmAdapter(
  accountId: string,
  apiToken: string,
  fetchFn: typeof fetch = fetch,
  activeModels?: readonly CloudflareModelSpec[]
): LlmChatPort {
  const baseUrl = getCloudflareAiBaseUrl(accountId)

  return {
    async complete({
      model,
      messages,
      temperature = 0.5,
      maxTokens,
      enableThinking,
      responseFormat,
      tools,
      toolChoice,
    }) {
      const sendRequest = async (includeThinkingKwargs: boolean) => {
        const payload: Record<string, unknown> = {
          model,
          messages,
          temperature,
          stream: false,
        }
        if (typeof maxTokens === 'number') {
          payload.max_tokens = maxTokens
        }
        if (responseFormat) {
          payload.response_format = responseFormat
        }
        if (tools && tools.length > 0) {
          payload.tools = tools
          payload.tool_choice = toolChoice === 'any' ? 'required' : toolChoice || 'auto'
        }
        if (includeThinkingKwargs && typeof enableThinking === 'boolean') {
          payload.chat_template_kwargs = { enable_thinking: enableThinking }
        }

        return fetchFn(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiToken}`,
          },
          signal: AbortSignal.timeout(45000),
          body: JSON.stringify(payload),
        })
      }

      const shouldSendThinking =
        typeof enableThinking === 'boolean' && modelSupportsThinking(model, activeModels)

      let res = await sendRequest(shouldSendThinking)
      if (!res.ok && shouldSendThinking) {
        const errorText = await res.text()
        if (isThinkingKwargsRejection(res.status, errorText)) {
          res = await sendRequest(false)
        } else {
          const err = new Error(`Ghost AI API error (${res.status}): ${errorText}`)
          ;(err as Error & { statusCode?: number }).statusCode = res.status
          throw err
        }
      }

      if (!res.ok) {
        const errorText = await res.text()
        const err = new Error(`Ghost AI API error (${res.status}): ${errorText}`)
        ;(err as Error & { statusCode?: number }).statusCode = res.status
        throw err
      }

      const data: unknown = await res.json()
      return parseCloudflareAiChatResponse(data)
    },
  }
}

export interface DesignPipelineInput {
  prompt: string
  model?: string
  effort?: string
  currentNodes?: CanvasNodeLike[]
  currentEdges?: CanvasEdgeLike[]
  selectedNodeIds?: string[]
  selectedEdgeIds?: string[]
  viewportCenter?: { x: number; y: number }
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  maxToolRounds?: number
}

export interface DesignPipelineOutput {
  summary: string
  steps: CanvasToolStep[]
  model: string
  usage?: LlmTokenUsage
  nodes?: CanvasNodeLike[]
  edges?: CanvasEdgeLike[]
}

const MAX_TOOL_ROUNDS = 3

async function completeWithModelFallback(
  llm: LlmChatPort,
  selectedModel: string,
  fastFallbackModel: string,
  request: Omit<LlmChatRequest, 'model'>
): Promise<{ response: LlmChatResponse; modelUsed: string }> {
  try {
    const response = await llm.complete({ ...request, model: selectedModel })
    return { response, modelUsed: selectedModel }
  } catch (primaryErr) {
    if (!isCloudflareFallbackStatus(primaryErr) || selectedModel === fastFallbackModel) {
      throw primaryErr
    }
    const response = await llm.complete({ ...request, model: fastFallbackModel })
    return { response, modelUsed: fastFallbackModel }
  }
}

function serializeToolBatchSignature(toolCalls: LlmToolCall[]): string {
  return toolCalls
    .map((tc) => {
      const rawArgs = tc.function?.arguments
      const argStr = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs ?? {})
      return `${tc.function?.name || ''}:${argStr}`
    })
    .join('|')
}

/**
 * Executes the full AI architecture design pipeline (prompt assembly, primary
 * -> fallback model retry, multi-round self-healing tool execution / JSON fallback
 * / chat-only reply, and offline fallback) behind an optional `LlmChatPort`.
 */
export async function runDesignPipeline(
  input: DesignPipelineInput,
  deps: { llm?: LlmChatPort | null; activeModels?: readonly CloudflareModelSpec[] } = {}
): Promise<DesignPipelineOutput> {
  const cleanPrompt = input.prompt.trim()
  const selectedModel = resolveCloudflareModel(input.model, deps.activeModels, 'smart')
  const fastFallbackModel = resolveCloudflareModel('fast', deps.activeModels, 'fast')
  const effortConfig = getEffortConfig(input.effort)
  const hasExistingNodes = Array.isArray(input.currentNodes) && input.currentNodes.length > 0

  let graph: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } | null = null
  let summary = ''
  let steps: CanvasToolStep[] = []
  let modelUsed = selectedModel
  let totalUsage: LlmTokenUsage | undefined

  if (!deps.llm) {
    const offlineResult = generateOfflineArchitecture(
      cleanPrompt,
      input.currentNodes,
      input.currentEdges,
      input.selectedNodeIds,
      input.viewportCenter
    )
    graph = { nodes: offlineResult.nodes, edges: offlineResult.edges }
    summary = offlineResult.summary
    steps = [
      {
        id: 'offline-1',
        tool: hasExistingNodes ? 'update_nodes' : 'set_architecture',
        label: hasExistingNodes
          ? `Refined canvas (${offlineResult.nodes.length} nodes)`
          : `Synthesized ${offlineResult.nodes.length} nodes & ${offlineResult.edges.length} edges`,
        status: 'done',
      },
    ]
  } else {
    const messages: LlmChatMessage[] = [{ role: 'system', content: ARCHITECT_SYSTEM_PROMPT }]

    if (hasExistingNodes) {
      const compactGraph = serializeGraphCompact(input.currentNodes!, input.currentEdges || [], {
        selectedNodeIds: input.selectedNodeIds,
        selectedEdgeIds: input.selectedEdgeIds,
      })
      const contextLines = [`CANVAS:\n${compactGraph}`]
      if (input.selectedNodeIds && input.selectedNodeIds.length > 0) {
        contextLines.push(`SELECTED_NODES: ${input.selectedNodeIds.join(', ')}`)
      }
      if (input.selectedEdgeIds && input.selectedEdgeIds.length > 0) {
        contextLines.push(`SELECTED_EDGES: ${input.selectedEdgeIds.join(', ')}`)
      }
      if (
        input.viewportCenter &&
        Number.isFinite(input.viewportCenter.x) &&
        Number.isFinite(input.viewportCenter.y)
      ) {
        contextLines.push(
          `VIEWPORT_CENTER: ${Math.round(input.viewportCenter.x)},${Math.round(input.viewportCenter.y)}`
        )
      }
      messages.push({ role: 'user', content: contextLines.join('\n') })
    }

    if (input.history && input.history.length > 0) {
      for (const msg of input.history.slice(-4)) {
        if (msg.content && msg.content.trim()) {
          messages.push({
            role: msg.role,
            content: msg.content.trim().slice(0, 240),
          })
        }
      }
    }

    const userInstruction = effortConfig.detailHint
      ? `${cleanPrompt}\n[Guidance: ${effortConfig.detailHint}]`
      : cleanPrompt
    messages.push({ role: 'user', content: userInstruction })

    try {
      const initialCompletion = await completeWithModelFallback(
        deps.llm,
        selectedModel,
        fastFallbackModel,
        {
          messages,
          temperature: effortConfig.temperature,
          maxTokens: effortConfig.maxTokens,
          enableThinking: effortConfig.enableThinking,
          tools: CF_CANVAS_TOOLS,
          toolChoice: 'auto',
        }
      )
      let response = initialCompletion.response
      modelUsed = initialCompletion.modelUsed
      totalUsage = addUsage(totalUsage, response.usage)

      let workingState: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } = {
        nodes: hasExistingNodes ? [...input.currentNodes!] : [],
        edges: hasExistingNodes ? [...(input.currentEdges || [])] : [],
      }

      if (response.toolCalls.length > 0) {
        const summaries: string[] = []
        let prevBatchSignature = ''
        let lastContent = response.content

        const allowedToolRounds = Math.max(
          1,
          Math.min(MAX_TOOL_ROUNDS, input.maxToolRounds ?? MAX_TOOL_ROUNDS)
        )
        for (let round = 0; round < allowedToolRounds; round++) {
          if (response.toolCalls.length === 0) break

          const batchSignature = serializeToolBatchSignature(response.toolCalls)
          if (round > 0 && batchSignature === prevBatchSignature) {
            break
          }
          prevBatchSignature = batchSignature
          lastContent = response.content

          let roundFailed = 0
          const assistantToolCalls: NonNullable<LlmChatMessage['tool_calls']> = []
          const toolResultMessages: LlmChatMessage[] = []

          response.toolCalls.forEach((tc, idx) => {
            const toolName = tc.function?.name || `unknown-${idx}`
            const stepIndex = steps.length
            const rawArgs = tc.function?.arguments
            const argStr = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs ?? {})
            assistantToolCalls.push({
              id: tc.id,
              type: 'function',
              function: { name: toolName, arguments: argStr },
            })

            try {
              const executed = executeCanvasToolCall(workingState, toolName, rawArgs, stepIndex, {
                viewportCenter: input.viewportCenter,
              })
              workingState = executed.state
              steps.push(executed.step)
              if (executed.step.status !== 'done') roundFailed++
              if (executed.summary) summaries.push(executed.summary)
              toolResultMessages.push({
                role: 'tool',
                tool_call_id: tc.id,
                name: toolName,
                content: executed.output,
              })
            } catch (toolErr) {
              roundFailed++
              const detail = toolErr instanceof Error ? toolErr.message : String(toolErr)
              steps.push({
                id: `step-${stepIndex}-${toolName}`,
                tool: toolName,
                label: `Tool call ${toolName} failed`,
                status: 'failed',
                detail,
              })
              toolResultMessages.push({
                role: 'tool',
                tool_call_id: tc.id,
                name: toolName,
                content: JSON.stringify({ ok: false, error: detail }),
              })
            }
          })

          // Self-heal whenever any tool call in this round failed and rounds remain.
          if (roundFailed > 0 && round < allowedToolRounds - 1) {
            messages.push({
              role: 'assistant',
              content: response.content || '',
              tool_calls: assistantToolCalls,
            })
            messages.push(...toolResultMessages)
            const retryCompletion = await completeWithModelFallback(
              deps.llm,
              modelUsed,
              fastFallbackModel,
              {
                messages,
                temperature: Math.max(0.2, effortConfig.temperature - 0.1),
                maxTokens: effortConfig.maxTokens,
                enableThinking: effortConfig.enableThinking,
                tools: CF_CANVAS_TOOLS,
                toolChoice: 'auto',
              }
            )
            response = retryCompletion.response
            modelUsed = retryCompletion.modelUsed
            totalUsage = addUsage(totalUsage, response.usage)
            if (response.toolCalls.length === 0 && response.content) {
              lastContent = response.content
              break
            }
          } else {
            break
          }
        }

        graph = { nodes: workingState.nodes, edges: workingState.edges }
        summary = lastContent || summaries[0] || steps.map((s) => s.label).join('. ')
      } else if (response.content) {
        let jsonText = response.content
        if (jsonText.startsWith('```')) {
          jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
        }

        let parsed: Record<string, unknown> | null = null
        if (jsonText.trim().startsWith('{')) {
          try {
            const untyped: unknown = JSON.parse(jsonText)
            parsed =
              untyped !== null && typeof untyped === 'object' && !Array.isArray(untyped)
                ? (untyped as Record<string, unknown>)
                : null
          } catch {
            parsed = null
          }
        }

        if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          const executed = executeCanvasToolCall(workingState, 'set_architecture', parsed, 0, {
            viewportCenter: input.viewportCenter,
          })
          graph = { nodes: executed.state.nodes, edges: executed.state.edges }
          summary =
            executed.summary ||
            (hasExistingNodes
              ? 'Updated canvas architecture'
              : 'Generated initial system architecture')
          steps = [
            {
              id: 'json-fallback',
              tool: 'set_architecture',
              label: `Applied ${executed.state.nodes.length} nodes & ${executed.state.edges.length} edges`,
              status: 'done',
            },
          ]
        } else {
          summary = response.content
          steps = [
            {
              id: 'chat-reply',
              tool: 'respond',
              label: 'Answered without modifying canvas',
              status: 'done',
            },
          ]
        }
      }
    } catch (cfErr) {
      if (!isCloudflareFallbackStatus(cfErr)) throw cfErr
      const errMsg = cfErr instanceof Error ? cfErr.message : String(cfErr)
      console.warn(
        'Cloudflare Workers AI API unavailable, falling back to offline design generator:',
        errMsg
      )
      const offlineResult = generateOfflineArchitecture(
        cleanPrompt,
        input.currentNodes,
        input.currentEdges,
        input.selectedNodeIds,
        input.viewportCenter
      )
      graph = { nodes: offlineResult.nodes, edges: offlineResult.edges }
      summary = offlineResult.summary.replace(
        /Note: Configure CLOUDFLARE_ACCOUNT_ID.*$/,
        `Ghost AI API returned an error (${errMsg}). Used local fallback.`
      )
      steps = [
        {
          id: 'offline-fallback',
          tool: 'set_architecture',
          label: `Fallback: ${offlineResult.nodes.length} nodes & ${offlineResult.edges.length} edges`,
          status: 'done',
        },
      ]
    }
  }

  const baseResult: DesignPipelineOutput = {
    summary,
    steps,
    model: modelUsed,
    ...(totalUsage ? { usage: totalUsage } : {}),
  }
  return graph ? { ...baseResult, nodes: graph.nodes, edges: graph.edges } : baseResult
}

export interface SpecPipelineInput {
  nodes: CanvasNodeLike[]
  edges: CanvasEdgeLike[]
  instructions?: string
  template?: string
  model?: string
  effort?: string
  specId?: string
}

export interface SpecPipelineOutput {
  clientSpecId: string
  title: string
  filePath: string
  markdown: string
  model: string
  usage?: LlmTokenUsage
}

/**
 * Executes the AI technical specification pipeline (model fallback chain,
 * offline synthesis, title extraction, and blob upload with data-URI fallback)
 * behind optional `LlmChatPort` and `SpecUploadPort` adapters.
 */
export async function runSpecPipeline(
  input: SpecPipelineInput,
  deps: {
    llm?: LlmChatPort | null
    uploadSpec?: SpecUploadPort | null
    activeModels?: readonly CloudflareModelSpec[]
  } = {}
): Promise<SpecPipelineOutput> {
  const primaryModel = resolveCloudflareModel(input.model, deps.activeModels, 'spec')
  const smartFallback = resolveCloudflareModel('smart', deps.activeModels, 'smart')
  const fastFallback = resolveCloudflareModel('fast', deps.activeModels, 'fast')
  const effortConfig = getEffortConfig(input.effort)
  const specTemplate = resolveSpecTemplate(input.template)
  const cleanInstructions = input.instructions?.trim()

  let markdown = ''
  let modelUsed = primaryModel
  let usage: LlmTokenUsage | undefined

  if (!deps.llm) {
    markdown = generateOfflineSpecMarkdown(input.nodes, input.edges, {
      template: specTemplate.key,
      instructions: cleanInstructions,
    })
  } else {
    const graphDescription = serializeGraphCompact(input.nodes, input.edges)
    const userSections = [
      `TEMPLATE: ${specTemplate.name}\nTEMPLATE_GUIDANCE: ${specTemplate.guidance}`,
      ...(cleanInstructions ? [`CUSTOM_INSTRUCTIONS: ${cleanInstructions}`] : []),
      `GRAPH:\n${graphDescription}`,
    ]
    const specMessages: LlmChatMessage[] = [
      { role: 'system', content: COMPACT_SPEC_SYSTEM_PROMPT },
      { role: 'user', content: userSections.join('\n\n') },
    ]

    const specCandidates = Array.from(
      new Set([primaryModel, smartFallback, fastFallback])
    )

    let lastErr: unknown = null
    for (const candidateModel of specCandidates) {
      try {
        const res = await deps.llm.complete({
          model: candidateModel,
          messages: specMessages,
          temperature: 0.45,
          maxTokens: Math.max(2048, effortConfig.maxTokens),
          enableThinking: effortConfig.enableThinking,
        })
        markdown = res.content
        modelUsed = candidateModel
        usage = res.usage
        lastErr = null
        break
      } catch (err) {
        if (!isCloudflareFallbackStatus(err)) throw err
        lastErr = err
      }
    }

    if (!markdown) {
      console.warn(
        'Cloudflare Workers AI API unavailable, falling back to offline spec generator:',
        lastErr
      )
      markdown = generateOfflineSpecMarkdown(input.nodes, input.edges, {
        template: specTemplate.key,
        instructions: cleanInstructions,
      })
    }
  }

  const clientSpecId = input.specId ?? `spec-${Date.now()}`
  const title = extractSpecTitle(markdown)
  let filePath = `data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`

  if (deps.uploadSpec) {
    try {
      const uploadedUrl = await deps.uploadSpec({ specId: clientSpecId, content: markdown })
      if (uploadedUrl) {
        filePath = uploadedUrl
      }
    } catch (uploadErr) {
      console.warn('Spec upload failed, using data URI fallback:', uploadErr)
    }
  }

  return {
    clientSpecId,
    title,
    filePath,
    markdown,
    model: modelUsed,
    ...(usage ? { usage } : {}),
  }
}
