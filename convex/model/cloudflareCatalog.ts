export const CLOUDFLARE_API_ORIGIN = 'https://api.cloudflare.com/client/v4'

export function getCloudflareAiBaseUrl(accountId: string): string {
  return `${CLOUDFLARE_API_ORIGIN}/accounts/${encodeURIComponent(accountId.trim())}/ai`
}

export type CloudflareModelTier = 'smart' | 'fast' | 'spec'

export interface CloudflareModelSpec {
  modelId: string
  name: string
  tag: string
  tier: CloudflareModelTier
  supportsTools: boolean
  supportsThinking: boolean
  isDefault?: boolean
  priority: number
}

export interface VerifiedCloudflareModel extends CloudflareModelSpec {
  active: boolean
  lastVerifiedAt: number
  lastError?: string
}

/**
 * Curated Cloudflare Workers AI models supporting OpenAI-compatible function
 * calling, canvas JSON generation, and Markdown technical spec writing.
 *
 * Fast tier models are available to Starter accounts under strict daily caps
 * and the global free-tier Neuron circuit breaker. Smart and Spec tiers are
 * restricted to Pro and Team plans.
 */
export const CURATED_CLOUDFLARE_MODELS: readonly CloudflareModelSpec[] = [
  {
    modelId: '@cf/ibm-granite/granite-4.0-h-micro',
    name: 'Granite 4.0 Micro',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: false,
    priority: 10,
  },
  {
    modelId: '@cf/zai-org/glm-4.7-flash',
    name: 'GLM 4.7 Flash',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: true,
    priority: 15,
  },
  {
    modelId: '@cf/meta/llama-3.1-8b-instruct-fast',
    name: 'Llama 3.1 8B Fast',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: false,
    priority: 20,
  },
  {
    modelId: '@cf/meta/llama-4-scout-17b-16e-instruct',
    name: 'Llama 4 Scout',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: false,
    isDefault: true,
    priority: 30,
  },
  {
    modelId: '@cf/mistralai/mistral-small-3.1-24b-instruct',
    name: 'Mistral Small 3.1',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: false,
    priority: 35,
  },
  {
    modelId: '@cf/qwen/qwen3-30b-a3b-fp8',
    name: 'Qwen3 30B A3B',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 40,
  },
  {
    modelId: '@cf/qwen/qwen3.8-27b',
    name: 'Qwen 3.8 27B',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 45,
  },
  {
    modelId: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    name: 'Llama 3.3 70B',
    tag: 'Spec',
    tier: 'spec',
    supportsTools: true,
    supportsThinking: false,
    priority: 50,
  },
]

export const DEFAULT_FAST_CF_MODEL = '@cf/ibm-granite/granite-4.0-h-micro'
export const DEFAULT_SMART_CF_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct'
export const DEFAULT_SPEC_CF_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'

const CURATED_BY_ID = new Map<string, CloudflareModelSpec>(
  CURATED_CLOUDFLARE_MODELS.map((model) => [model.modelId, model])
)

const NON_TOOL_LLM_PATTERNS = [
  'embed',
  'rerank',
  'guard',
  'shield',
  'safety',
  'clip',
  'flux',
  'sdxl',
  'stable-diffusion',
  'dreamshaper',
  'whisper',
  'translation',
  'm2m100',
  'resnet',
  'detr',
  'bge',
  'melotts',
  'aura',
  'nova-3',
  'audio',
  'speech',
  'image-classification',
  'object-detection',
  'summarization',
  'sentiment',
  'bart',
  'distilbert',
]

export function isExcludedCloudflareModelId(modelId: string): boolean {
  const lower = modelId.toLowerCase()
  return NON_TOOL_LLM_PATTERNS.some((pattern) => lower.includes(pattern))
}

/**
 * Filters raw model IDs returned by Cloudflare Workers AI model search down to
 * curated tool-calling and spec-capable LLM candidates, preserving priority order.
 */
export function selectCloudflareCandidates(
  rawModelIds: readonly string[]
): CloudflareModelSpec[] {
  const available = new Set(
    rawModelIds
      .map((id) => id.trim())
      .filter((id) => id.length > 0 && !isExcludedCloudflareModelId(id))
  )

  return CURATED_CLOUDFLARE_MODELS.filter((candidate) => available.has(candidate.modelId)).sort(
    (a, b) => a.priority - b.priority
  )
}

/**
 * Parses Cloudflare Workers AI `GET /ai/models/search` payload into `@cf/...`
 * model identifier strings. Checks both `name` and `id` because Cloudflare
 * returns the `@cf/...` slug in `name` on several catalog endpoints.
 */
export function parseCloudflareModelsListResponse(payload: unknown): string[] {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return []
  }
  const result = (payload as { result?: unknown }).result
  if (!Array.isArray(result)) return []
  const ids = new Set<string>()
  for (const entry of result) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue
    const record = entry as { id?: unknown; name?: unknown }
    if (typeof record.name === 'string' && record.name.trim().length > 0) {
      ids.add(record.name.trim())
    }
    if (typeof record.id === 'string' && record.id.trim().length > 0) {
      ids.add(record.id.trim())
    }
  }
  return Array.from(ids)
}

export async function fetchAvailableCloudflareModelIds(
  accountId: string,
  apiToken: string,
  fetchFn: typeof fetch = fetch
): Promise<string[]> {
  const baseUrl = getCloudflareAiBaseUrl(accountId)
  const res = await fetchFn(
    `${baseUrl}/models/search?task=${encodeURIComponent('Text Generation')}&per_page=100`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
      signal: AbortSignal.timeout(10000),
    }
  )

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    const err = new Error(`Cloudflare Workers AI models fetch error (${res.status}): ${errText}`)
    ;(err as Error & { statusCode?: number }).statusCode = res.status
    throw err
  }

  const data: unknown = await res.json()
  return parseCloudflareModelsListResponse(data)
}

const PROBE_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'ping',
      description: 'Health check tool for verifying tool calling support.',
      parameters: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
        },
      },
    },
  },
]

function isChatTemplateKwargsUnsupported(status: number, bodyText: string): boolean {
  if (status !== 400 && status !== 422) return false
  const lower = bodyText.toLowerCase()
  return (
    lower.includes('chat_template_kwargs') ||
    lower.includes('enable_thinking') ||
    lower.includes('extra_forbidden') ||
    lower.includes('extra inputs are not permitted')
  )
}

/**
 * Probes a single Cloudflare Workers AI candidate endpoint with a minimal
 * tool-enabled OpenAI-compatible completion request to verify availability and
 * tool schema support.
 */
export async function probeCloudflareToolEndpoint(
  accountId: string,
  apiToken: string,
  candidate: CloudflareModelSpec,
  fetchFn: typeof fetch = fetch,
  now: number = Date.now(),
  timeoutMs: number = 12000
): Promise<VerifiedCloudflareModel> {
  const baseUrl = getCloudflareAiBaseUrl(accountId)

  const attempt = async (includeThinkingKwargs: boolean) => {
    const payload: Record<string, unknown> = {
      model: candidate.modelId,
      messages: [{ role: 'user', content: 'Respond with ok.' }],
      max_tokens: 32,
      temperature: 0,
      tools: PROBE_TOOLS,
      tool_choice: 'auto',
      stream: false,
    }
    if (includeThinkingKwargs) {
      payload.chat_template_kwargs = { enable_thinking: false }
    }

    return fetchFn(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(payload),
    })
  }

  try {
    let supportsThinking = candidate.supportsThinking
    let res = await attempt(supportsThinking)

    if (!res.ok && supportsThinking) {
      const bodyText = await res.text().catch(() => '')
      if (isChatTemplateKwargsUnsupported(res.status, bodyText)) {
        supportsThinking = false
        res = await attempt(false)
      } else {
        return {
          ...candidate,
          supportsThinking,
          active: false,
          lastVerifiedAt: now,
          lastError: `HTTP ${res.status}: ${bodyText.slice(0, 200)}`,
        }
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      return {
        ...candidate,
        supportsThinking,
        active: false,
        lastVerifiedAt: now,
        lastError: `HTTP ${res.status}: ${errText.slice(0, 200)}`,
      }
    }

    const json: unknown = await res.json().catch(() => null)
    const hasChoice =
      json !== null &&
      typeof json === 'object' &&
      Array.isArray((json as { choices?: unknown }).choices) &&
      (json as { choices: unknown[] }).choices.length > 0

    if (!hasChoice) {
      return {
        ...candidate,
        supportsThinking,
        active: false,
        lastVerifiedAt: now,
        lastError: 'Empty choices returned by probe',
      }
    }

    return {
      ...candidate,
      supportsThinking,
      active: true,
      lastVerifiedAt: now,
    }
  } catch (err: unknown) {
    return {
      ...candidate,
      active: false,
      lastVerifiedAt: now,
      lastError: err instanceof Error ? err.message : String(err),
    }
  }
}

export function getCuratedModelSpec(modelId: string): CloudflareModelSpec | undefined {
  return CURATED_BY_ID.get(modelId)
}

export function pickModelForTier(
  tier: CloudflareModelTier,
  activeModels?: readonly CloudflareModelSpec[]
): string {
  const pool =
    activeModels && activeModels.length > 0 ? activeModels : CURATED_CLOUDFLARE_MODELS
  const exact = pool.find((m) => m.tier === tier)
  if (exact) return exact.modelId
  if (tier === 'fast') return pool.find((m) => m.tier === 'smart')?.modelId || DEFAULT_FAST_CF_MODEL
  if (tier === 'spec') return pool.find((m) => m.tier === 'smart')?.modelId || DEFAULT_SPEC_CF_MODEL
  return pool[0]?.modelId || DEFAULT_SMART_CF_MODEL
}
