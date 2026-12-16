import { describe, it, expect, vi } from 'vitest'
import {
  CURATED_NIM_MODELS,
  isExcludedNimModelId,
  parseNimModelsListResponse,
  probeNimToolEndpoint,
  selectNimCandidates,
} from './nimCatalog'

describe('NVIDIA NIM Model Catalog & Daily Verification', () => {
  it('excludes non-LLM, embedding, vision, audio, and safety endpoints while keeping Nemotron Super', () => {
    expect(isExcludedNimModelId('nvidia/nv-embedqa-mistral-7b-v2')).toBe(true)
    expect(isExcludedNimModelId('nvidia/llama-3.2-nemoretriever-1b-vlm-embed-v1')).toBe(true)
    expect(isExcludedNimModelId('nvidia/llama-3.1-nemotron-safety-guard-8b-v3')).toBe(true)
    expect(isExcludedNimModelId('nvidia/cosmos-reason2-8b')).toBe(true)
    expect(isExcludedNimModelId('nvidia/nvclip')).toBe(true)
    expect(isExcludedNimModelId('nvidia/nemotron-3.5-super-vl-120b-a12b')).toBe(false)
    expect(isExcludedNimModelId('qwen/qwen4-35b-a3b')).toBe(false)
  })

  it('parses /v1/models and filters strictly to curated tool-capable candidates in priority order', () => {
    const rawIds = parseNimModelsListResponse({
      object: 'list',
      data: [
        { id: 'nvidia/embed-qa-4' },
        { id: 'minimaxai/minimax-m3.1-flash' },
        { id: 'some/random-non-tool-model' },
        { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b' },
        { id: 'qwen/qwen4-35b-a3b' },
      ],
    })

    const selected = selectNimCandidates(rawIds)
    expect(selected.map((m) => m.modelId)).toEqual([
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'qwen/qwen4-35b-a3b',
      'minimaxai/minimax-m3.1-flash',
    ])
  })

  it('probes candidate endpoints, falls back cleanly when chat_template_kwargs is rejected, and marks paid/402 endpoints inactive', async () => {
    const nemotron = CURATED_NIM_MODELS[0]
    const minimax = CURATED_NIM_MODELS.find((m) => m.modelId === 'minimaxai/minimax-m3.1-flash')!

    let calls = 0
    const retryFetch = vi.fn(async () => {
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

    const verifiedNemotron = await probeNimToolEndpoint('nvapi-test', nemotron, retryFetch, 1000)
    expect(verifiedNemotron.active).toBe(true)
    expect(verifiedNemotron.supportsThinking).toBe(false)
    expect(verifiedNemotron.lastVerifiedAt).toBe(1000)

    const forbiddenFetch = vi.fn(async () => {
      return new Response('Credits exhausted', { status: 402 })
    }) as unknown as typeof fetch

    const rejectedMinimax = await probeNimToolEndpoint('nvapi-test', minimax, forbiddenFetch, 2000)
    expect(rejectedMinimax.active).toBe(false)
    expect(rejectedMinimax.lastError).toContain('HTTP 402')
  })
})
