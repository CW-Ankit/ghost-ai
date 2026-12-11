import {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  MISTRAL_CANVAS_TOOLS,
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

export const ALLOWED_MISTRAL_MODELS = new Set([
  'ministral-14b-latest',
  'ministral-8b-latest',
  'ministral-3b-latest',
  'codestral-latest',
  'mistral-code-latest',
])

export const MODEL_ALIASES: Record<string, string> = {
  // App settings keys (`useAppSettings`)
  'ministral-14b': 'ministral-14b-latest',
  'ministral-8b': 'ministral-8b-latest',
  codestral: 'codestral-latest',
  // Legacy aliases
  'mistral-small-latest': 'ministral-8b-latest',
  'mistral-small': 'ministral-8b-latest',
  'magistral-small-latest': 'ministral-14b-latest',
  'magistral-small': 'ministral-14b-latest',
}

export function resolveMistralModel(requested?: string, fallback = 'ministral-14b-latest'): string {
  if (requested) {
    if (ALLOWED_MISTRAL_MODELS.has(requested)) return requested
    if (requested in MODEL_ALIASES) return MODEL_ALIASES[requested]
  }
  return fallback
}

export function isMistralFallbackStatus(error: unknown): boolean {
  const status = (error as { statusCode?: number } | null)?.statusCode
  if (status === 401 || status === 402 || status === 403 || status === 404 || status === 429) {
    return true
  }
  const msg = error instanceof Error ? error.message : String(error)
  return (
    msg.includes('Mistral API error (401)') ||
    msg.includes('Mistral API error (402)') ||
    msg.includes('Mistral API error (403)') ||
    msg.includes('Mistral API error (404)') ||
    msg.includes('Mistral API error (429)')
  )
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

export interface LlmChatRequest {
  model: string
  messages: LlmChatMessage[]
  temperature?: number
  maxTokens?: number
  responseFormat?: { type: 'json_object' }
  tools?: typeof MISTRAL_CANVAS_TOOLS
  toolChoice?: 'auto' | 'any' | 'none'
}

export interface LlmChatResponse {
  content: string
  toolCalls: LlmToolCall[]
}

export interface LlmChatPort {
  complete(request: LlmChatRequest): Promise<LlmChatResponse>
}

export type SpecUploadPort = (payload: {
  specId: string
  content: string
}) => Promise<string | null>

/** Parses raw Mistral Chat Completions JSON into normalized `LlmChatResponse`. */
export function parseMistralChatResponse(data: unknown): LlmChatResponse {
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

  let content = ''
  if (typeof message?.content === 'string') {
    content = message.content.trim()
  } else if (Array.isArray(message?.content)) {
    content = (message.content as unknown[])
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          const textVal = (part as { text?: unknown }).text
          return typeof textVal === 'string' ? textVal : ''
        }
        return ''
      })
      .join('')
      .trim()
  }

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
    throw new Error('Mistral AI returned an empty response')
  }

  return { content, toolCalls }
}

/** Creates a production Mistral HTTP adapter implementing `LlmChatPort`. */
export function createMistralLlmAdapter(
  apiKey: string,
  fetchFn: typeof fetch = fetch
): LlmChatPort {
  return {
    async complete({
      model,
      messages,
      temperature = 0.5,
      maxTokens,
      responseFormat,
      tools,
      toolChoice,
    }) {
      const payload: Record<string, unknown> = {
        model,
        messages,
        temperature,
      }
      if (typeof maxTokens === 'number') {
        payload.max_tokens = maxTokens
      }
      if (responseFormat) {
        payload.response_format = responseFormat
      }
      if (tools && tools.length > 0) {
        payload.tools = tools
        payload.tool_choice = toolChoice || 'auto'
      }

      const res = await fetchFn('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errorText = await res.text()
        const err = new Error(`Mistral API error (${res.status}): ${errorText}`)
        ;(err as Error & { statusCode?: number }).statusCode = res.status
        throw err
      }

      const data: unknown = await res.json()
      return parseMistralChatResponse(data)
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
}

export interface DesignPipelineOutput {
  summary: string
  steps: CanvasToolStep[]
  model: string
  nodes?: CanvasNodeLike[]
  edges?: CanvasEdgeLike[]
}

const MAX_TOOL_ROUNDS = 3

async function completeWithModelFallback(
  llm: LlmChatPort,
  selectedModel: string,
  request: Omit<LlmChatRequest, 'model'>
): Promise<LlmChatResponse> {
  try {
    return await llm.complete({ ...request, model: selectedModel })
  } catch (primaryErr) {
    if (!isMistralFallbackStatus(primaryErr) || selectedModel === 'ministral-8b-latest') {
      throw primaryErr
    }
    return await llm.complete({ ...request, model: 'ministral-8b-latest' })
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
  deps: { llm?: LlmChatPort | null } = {}
): Promise<DesignPipelineOutput> {
  const cleanPrompt = input.prompt.trim()
  const selectedModel = resolveMistralModel(input.model, 'ministral-14b-latest')
  const effortConfig = getEffortConfig(input.effort)
  const hasExistingNodes = Array.isArray(input.currentNodes) && input.currentNodes.length > 0

  let graph: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } | null = null
  let summary = ''
  let steps: CanvasToolStep[] = []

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
      let response = await completeWithModelFallback(deps.llm, selectedModel, {
        messages,
        temperature: effortConfig.temperature,
        maxTokens: effortConfig.maxTokens,
        tools: MISTRAL_CANVAS_TOOLS,
        toolChoice: 'auto',
      })

      let workingState: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } = {
        nodes: hasExistingNodes ? [...input.currentNodes!] : [],
        edges: hasExistingNodes ? [...(input.currentEdges || [])] : [],
      }

      if (response.toolCalls.length > 0) {
        const summaries: string[] = []
        let prevBatchSignature = ''
        let lastContent = response.content

        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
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
          if (roundFailed > 0 && round < MAX_TOOL_ROUNDS - 1) {
            messages.push({
              role: 'assistant',
              content: response.content || '',
              tool_calls: assistantToolCalls,
            })
            messages.push(...toolResultMessages)
            response = await completeWithModelFallback(deps.llm, selectedModel, {
              messages,
              temperature: Math.max(0.2, effortConfig.temperature - 0.1),
              maxTokens: effortConfig.maxTokens,
              tools: MISTRAL_CANVAS_TOOLS,
              toolChoice: 'auto',
            })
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
    } catch (mistralErr) {
      if (!isMistralFallbackStatus(mistralErr)) throw mistralErr
      const errMsg = mistralErr instanceof Error ? mistralErr.message : String(mistralErr)
      console.warn('Mistral API unavailable, falling back to offline design generator:', errMsg)
      const offlineResult = generateOfflineArchitecture(
        cleanPrompt,
        input.currentNodes,
        input.currentEdges,
        input.selectedNodeIds,
        input.viewportCenter
      )
      graph = { nodes: offlineResult.nodes, edges: offlineResult.edges }
      summary = offlineResult.summary.replace(
        /Note: Configure MISTRAL_API_KEY.*$/,
        `Mistral API returned an error (${errMsg}). Used local fallback.`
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

  const baseResult: DesignPipelineOutput = { summary, steps, model: selectedModel }
  return graph ? { ...baseResult, nodes: graph.nodes, edges: graph.edges } : baseResult
}

export interface SpecPipelineInput {
  nodes: CanvasNodeLike[]
  edges: CanvasEdgeLike[]
  model?: string
  effort?: string
  specId?: string
}

export interface SpecPipelineOutput {
  clientSpecId: string
  title: string
  filePath: string
  markdown: string
}

/**
 * Executes the AI technical specification pipeline (model fallback chain,
 * offline synthesis, title extraction, and blob upload with data-URI fallback)
 * behind optional `LlmChatPort` and `SpecUploadPort` adapters.
 */
export async function runSpecPipeline(
  input: SpecPipelineInput,
  deps: { llm?: LlmChatPort | null; uploadSpec?: SpecUploadPort | null } = {}
): Promise<SpecPipelineOutput> {
  const primaryModel = resolveMistralModel(input.model, 'ministral-14b-latest')
  const effortConfig = getEffortConfig(input.effort)

  let markdown = ''
  if (!deps.llm) {
    markdown = generateOfflineSpecMarkdown(input.nodes, input.edges)
  } else {
    const graphDescription = serializeGraphCompact(input.nodes, input.edges)
    const specMessages: LlmChatMessage[] = [
      { role: 'system', content: COMPACT_SPEC_SYSTEM_PROMPT },
      { role: 'user', content: `GRAPH:\n${graphDescription}` },
    ]

    const specCandidates = Array.from(
      new Set([primaryModel, 'ministral-8b-latest', 'codestral-latest'])
    )

    let lastErr: unknown = null
    for (const candidateModel of specCandidates) {
      try {
        const res = await deps.llm.complete({
          model: candidateModel,
          messages: specMessages,
          temperature: 0.45,
          maxTokens: Math.max(2048, effortConfig.maxTokens),
        })
        markdown = res.content
        lastErr = null
        break
      } catch (err) {
        if (!isMistralFallbackStatus(err)) throw err
        lastErr = err
      }
    }

    if (!markdown) {
      console.warn('Mistral API unavailable, falling back to offline spec generator:', lastErr)
      markdown = generateOfflineSpecMarkdown(input.nodes, input.edges)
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

  return { clientSpecId, title, filePath, markdown }
}
