export const NVIDIA_NIM_BASE_URL = 'https://integrate.api.nvidia.com/v1'

export type NimModelTier = 'smart' | 'fast' | 'spec'

export interface NimModelSpec {
  modelId: string
  name: string
  tag: string
  tier: NimModelTier
  supportsTools: boolean
  supportsThinking: boolean
  isDefault?: boolean
  priority: number
}

export interface VerifiedNimModel extends NimModelSpec {
  active: boolean
  lastVerifiedAt: number
  lastError?: string
}

/**
 * Curated NVIDIA NIM models verified against live `integrate.api.nvidia.com/v1`
 * for OpenAI-compatible tool calling, canvas JSON generation, and Markdown spec writing.
 */
export const CURATED_NIM_MODELS: readonly NimModelSpec[] = [
  {
    modelId: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    name: 'Nemotron 3.5 Super',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    isDefault: true,
    priority: 10,
  },
  {
    modelId: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    name: 'Nemotron 3.5 Lightning',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 15,
  },
  {
    modelId: 'qwen/qwen4-35b-a3b',
    name: 'Qwen4 35B',
    tag: 'Spec',
    tier: 'spec',
    supportsTools: true,
    supportsThinking: true,
    priority: 20,
  },
  {
    modelId: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    name: 'Nemotron 3 Nano',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 25,
  },
  {
    modelId: 'minimaxai/minimax-m3.1-flash',
    name: 'MiniMax M3.1 Flash',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: false,
    priority: 30,
  },
  {
    modelId: 'poolside/laguna-xs-2.1',
    name: 'Laguna XS 2.1',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: false,
    priority: 35,
  },
  {
    modelId: 'nvidia/nemotron-3-ultra-550b-a55b',
    name: 'Nemotron 3 Ultra',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 40,
  },
  {
    modelId: 'moonshotai/kimi-k3.1-pro',
    name: 'Kimi K3.1 Pro',
    tag: 'Smart',
    tier: 'smart',
    supportsTools: true,
    supportsThinking: true,
    priority: 45,
  },
  {
    modelId: 'stepfun-ai/step-5-preview',
    name: 'Step 5 Preview',
    tag: 'Spec',
    tier: 'spec',
    supportsTools: true,
    supportsThinking: true,
    priority: 50,
  },
  {
    modelId: 'z-ai/glm-5.3-flash',
    name: 'GLM 5.3 Flash',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: false,
    priority: 55,
  },
  {
    modelId: 'nvidia/nemotron-3.5-bolt-e4b',
    name: 'Nemotron 3.5 Bolt',
    tag: 'Fast',
    tier: 'fast',
    supportsTools: true,
    supportsThinking: true,
    priority: 60,
  },
]

export const DEFAULT_SMART_NIM_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b'
export const DEFAULT_FAST_NIM_MODEL = 'minimaxai/minimax-m3.1-flash'
export const DEFAULT_SPEC_NIM_MODEL = 'qwen/qwen4-35b-a3b'

const CURATED_BY_ID = new Map<string, NimModelSpec>(
  CURATED_NIM_MODELS.map((model) => [model.modelId, model])
)

const NON_TOOL_LLM_PATTERNS = [
  'embed',
  'rerank',
  'guard',
  'shield',
  'safety',
  'clip',
  'vila',
  'cosmos',
  'sdxl',
  'flux',
  'whisper',
  'parakeet',
  'riva',
  'translate',
  'ocr',
  'parse',
  'reward',
  'gliner',
  'deplot',
  'paligemma',
  'bge',
  'e5',
  'nemoretriever',
  'diffusion',
  'trellis',
  'audio',
  'speech',
  'nv-ingest',
  'streampetr',
  'corrdiff',
  'fourcastnet',
  'video-detector',
  'ising-calibration',
  'decider',
]

export function isExcludedNimModelId(modelId: string): boolean {
  const lower = modelId.toLowerCase()
  return NON_TOOL_LLM_PATTERNS.some((pattern) => lower.includes(pattern))
}

/**
 * Filters raw model IDs returned by `GET /v1/models` down to curated
 * tool-calling and spec-capable LLM candidates, preserving priority order.
 */
export function selectNimCandidates(rawModelIds: readonly string[]): NimModelSpec[] {
  const available = new Set(
    rawModelIds
      .map((id) => id.trim())
      .filter((id) => id.length > 0 && !isExcludedNimModelId(id))
  )

  return CURATED_NIM_MODELS.filter((candidate) => available.has(candidate.modelId)).sort(
    (a, b) => a.priority - b.priority
  )
}

/**
 * Parses raw `GET /v1/models` OpenAI-compatible payload into model ID strings.
 */
export function parseNimModelsListResponse(payload: unknown): string[] {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return []
  }
  const data = (payload as { data?: unknown }).data
  if (!Array.isArray(data)) return []
  const ids: string[] = []
  for (const entry of data) {
    if (entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
      const id = (entry as { id?: unknown }).id
      if (typeof id === 'string' && id.trim().length > 0) {
        ids.push(id.trim())
      }
    }
  }
  return ids
}

export async function fetchAvailableNimModelIds(
  apiKey: string,
  fetchFn: typeof fetch = fetch
): Promise<string[]> {
  const res = await fetchFn(`${NVIDIA_NIM_BASE_URL}/models`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(10000),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    const err = new Error(`NVIDIA NIM models fetch error (${res.status}): ${errText}`)
    ;(err as Error & { statusCode?: number }).statusCode = res.status
    throw err
  }

  const data: unknown = await res.json()
  return parseNimModelsListResponse(data)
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
 * Probes a single NIM candidate endpoint with a minimal tool-enabled completion
 * request to verify free-tier availability and OpenAI tool schema support.
 */
export async function probeNimToolEndpoint(
  apiKey: string,
  candidate: NimModelSpec,
  fetchFn: typeof fetch = fetch,
  now: number = Date.now(),
  timeoutMs: number = 12000
): Promise<VerifiedNimModel> {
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

    return fetchFn(`${NVIDIA_NIM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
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

export function getCuratedModelSpec(modelId: string): NimModelSpec | undefined {
  return CURATED_BY_ID.get(modelId)
}

export function pickModelForTier(
  tier: NimModelTier,
  activeModels?: readonly NimModelSpec[]
): string {
  const pool =
    activeModels && activeModels.length > 0 ? activeModels : CURATED_NIM_MODELS
  const exact = pool.find((m) => m.tier === tier)
  if (exact) return exact.modelId
  if (tier === 'fast') return pool.find((m) => m.tier === 'smart')?.modelId || DEFAULT_FAST_NIM_MODEL
  if (tier === 'spec') return pool.find((m) => m.tier === 'smart')?.modelId || DEFAULT_SPEC_NIM_MODEL
  return pool[0]?.modelId || DEFAULT_SMART_NIM_MODEL
}
