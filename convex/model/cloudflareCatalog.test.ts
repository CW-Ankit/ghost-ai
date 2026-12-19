import { describe, it, expect, vi } from 'vitest'
import {
  CURATED_CLOUDFLARE_MODELS,
  getCloudflareAiBaseUrl,
  isExcludedCloudflareModelId,
  parseCloudflareModelsListResponse,
  probeCloudflareToolEndpoint,
  selectCloudflareCandidates,
} from './cloudflareCatalog'

describe('Cloudflare Workers AI Model Catalog & Daily Verification', () => {
  it('excludes non-LLM, embedding, image, audio, and safety models while keeping curated chat models', () => {
    expect(isExcludedCloudflareModelId('@cf/baai/bge-large-en-v1.5')).toBe(true)
    expect(isExcludedCloudflareModelId('@cf/black-forest-labs/flux-1-schnell')).toBe(true)
    expect(isExcludedCloudflareModelId('@cf/openai/whisper')).toBe(true)
    expect(isExcludedCloudflareModelId('@cf/meta/m2m100-1.2b')).toBe(true)
    expect(isExcludedCloudflareModelId('@cf/meta/llama-guard-3-8b')).toBe(true)
    expect(isExcludedCloudflareModelId('@cf/meta/llama-4-scout-17b-16e-instruct')).toBe(false)
    expect(isExcludedCloudflareModelId('@cf/ibm-granite/granite-4.0-h-micro')).toBe(false)
    expect(isExcludedCloudflareModelId('@cf/meta/llama-3.3-70b-instruct-fp8-fast')).toBe(false)
  })

  it('parses Cloudflare /ai/models/search results (using name and id) and filters to curated candidates in priority order', () => {
    const rawIds = parseCloudflareModelsListResponse({
      success: true,
      result: [
        { id: 'uuid-1', name: '@cf/baai/bge-base-en-v1.5' },
        { id: 'uuid-2', name: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
        { id: 'uuid-3', name: '@cf/some/uncurated-model' },
        { id: '@cf/ibm-granite/granite-4.0-h-micro' },
        { id: 'uuid-4', name: '@cf/meta/llama-4-scout-17b-16e-instruct' },
      ],
    })

    const selected = selectCloudflareCandidates(rawIds)
    expect(selected.map((m) => m.modelId)).toEqual([
      '@cf/ibm-granite/granite-4.0-h-micro',
      '@cf/meta/llama-4-scout-17b-16e-instruct',
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    ])
  })

  it('probes candidate endpoints against Cloudflare v1 chat completions, retries without chat_template_kwargs, and marks 429/402 inactive', async () => {
    const qwenThinking = CURATED_CLOUDFLARE_MODELS.find(
      (m) => m.modelId === '@cf/qwen/qwen3-30b-a3b-fp8'
    )!
    const granite = CURATED_CLOUDFLARE_MODELS.find(
      (m) => m.modelId === '@cf/ibm-granite/granite-4.0-h-micro'
    )!

    const calledUrls: string[] = []
    let calls = 0
    const retryFetch = vi.fn(async (url: RequestInfo | URL) => {
      calledUrls.push(String(url))
      calls++
      if (calls === 1) {
        return new Response(JSON.stringify({ detail: 'chat_template_kwargs not allowed' }), {
          status: 400,
        })
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'ok', tool_calls: [] } }],
        }),
        { status: 200 }
      )
    }) as unknown as typeof fetch

    const verified = await probeCloudflareToolEndpoint(
      'acc-123',
      'cf-token',
      qwenThinking,
      retryFetch,
      1000
    )
    expect(verified.active).toBe(true)
    expect(verified.supportsThinking).toBe(false)
    expect(verified.lastVerifiedAt).toBe(1000)
    expect(calledUrls[0]).toBe(`${getCloudflareAiBaseUrl('acc-123')}/v1/chat/completions`)

    const quotaFetch = vi.fn(async () => {
      return new Response('Daily Neuron quota exceeded', { status: 429 })
    }) as unknown as typeof fetch

    const rejected = await probeCloudflareToolEndpoint(
      'acc-123',
      'cf-token',
      granite,
      quotaFetch,
      2000
    )
    expect(rejected.active).toBe(false)
    expect(rejected.lastError).toContain('HTTP 429')
  })
})
