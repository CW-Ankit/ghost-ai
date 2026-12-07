import { describe, it, expect, vi } from 'vitest'
import {
  isMistralFallbackStatus,
  parseMistralChatResponse,
  resolveMistralModel,
  runDesignPipeline,
  runSpecPipeline,
  type LlmChatPort,
} from './aiPipeline'

describe('AI Pipeline & Model Ports', () => {
  it('resolves allowed models, app settings keys, and legacy aliases', () => {
    expect(resolveMistralModel('ministral-14b-latest')).toBe('ministral-14b-latest')
    expect(resolveMistralModel('ministral-14b')).toBe('ministral-14b-latest')
    expect(resolveMistralModel('ministral-8b')).toBe('ministral-8b-latest')
    expect(resolveMistralModel('codestral')).toBe('codestral-latest')
    expect(resolveMistralModel('mistral-small-latest')).toBe('ministral-8b-latest')
    expect(resolveMistralModel('unknown-model', 'ministral-8b-latest')).toBe('ministral-8b-latest')
  })

  it('detects Mistral fallback HTTP statuses from statusCode or Error messages', () => {
    const err429 = Object.assign(new Error('Rate limited'), { statusCode: 429 })
    expect(isMistralFallbackStatus(err429)).toBe(true)
    expect(isMistralFallbackStatus(new Error('Mistral API error (403): forbidden'))).toBe(true)
    expect(isMistralFallbackStatus(new Error('Mistral API error (500): server error'))).toBe(false)
  })

  it('parses Mistral tool calls and rejects truncated length responses', () => {
    expect(() =>
      parseMistralChatResponse({
        choices: [{ finish_reason: 'length', message: { content: 'partial' } }],
      })
    ).toThrow(/token limit reached/)

    const parsed = parseMistralChatResponse({
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: [{ text: 'Added cache' }],
            tool_calls: [
              {
                id: 'tc-1',
                function: { name: 'add_nodes', arguments: '{"nodes":[]}' },
              },
            ],
          },
        },
      ],
    })
    expect(parsed.content).toBe('Added cache')
    expect(parsed.toolCalls).toHaveLength(1)
    expect(parsed.toolCalls[0].function.name).toBe('add_nodes')
  })

  it('runs offline design synthesis when no LLM adapter is configured', async () => {
    const result = await runDesignPipeline({ prompt: 'Build a RAG AI agent' }, { llm: null })
    expect(result.nodes?.length).toBeGreaterThan(0)
    expect(result.edges?.length).toBeGreaterThan(0)
    expect(result.steps[0].status).toBe('done')
    // All offline nodes have explicit styles and edges have arrowType
    expect(result.nodes?.[0].style).toBeDefined()
    expect(result.edges?.[0].data.arrowType).toBe('arrow')
  })

  it('executes tool calls and isolates failing tool steps without aborting valid steps', async () => {
    const llm: LlmChatPort = {
      complete: vi.fn(async () => ({
        content: '',
        toolCalls: [
          {
            id: 'call-1',
            function: {
              name: 'set_architecture',
              arguments: JSON.stringify({
                summary: 'Built gateway and DB',
                nodes: [
                  { id: 'gw', label: 'Gateway', shape: 'diamond', color: 'blue', x: 100, y: 100 },
                  { id: 'db', label: 'Postgres', shape: 'cylinder', color: 'green', x: 360, y: 100 },
                ],
                edges: [{ id: 'e1', source: 'gw', target: 'db', label: 'SQL' }],
              }),
            },
          },
          {
            id: 'call-2',
            function: {
              name: 'unknown_tool',
              arguments: '{}',
            },
          },
        ],
      })),
    }

    const result = await runDesignPipeline({ prompt: 'Gateway + Postgres' }, { llm })
    expect(result.nodes).toHaveLength(2)
    expect(result.edges).toHaveLength(1)
    expect(result.steps).toHaveLength(2)
    expect(result.steps[0].status).toBe('done')
    expect(result.steps[1].status).toBe('failed')
  })

  it('returns chat-only reply without nodes/edges when LLM answers conversationally', async () => {
    const llm: LlmChatPort = {
      complete: vi.fn(async () => ({
        content: 'Your current diagram uses an API Gateway fronting Postgres.',
        toolCalls: [],
      })),
    }

    const result = await runDesignPipeline({ prompt: 'Explain this diagram' }, { llm })
    expect(result.nodes).toBeUndefined()
    expect(result.edges).toBeUndefined()
    expect(result.summary).toContain('API Gateway')
    expect(result.steps[0].tool).toBe('respond')
  })

  it('retries with ministral-8b-latest on 429 and falls back to offline when exhausted', async () => {
    const modelsTried: string[] = []
    const llm: LlmChatPort = {
      complete: vi.fn(async (req) => {
        modelsTried.push(req.model)
        throw Object.assign(new Error('Mistral API error (429): quota'), { statusCode: 429 })
      }),
    }

    const result = await runDesignPipeline(
      { prompt: 'Design an ecommerce platform', model: 'ministral-14b' },
      { llm }
    )
    expect(modelsTried).toEqual(['ministral-14b-latest', 'ministral-8b-latest'])
    expect(result.nodes?.length).toBeGreaterThan(0)
    expect(result.summary).toContain('Used local fallback')
  })

  it('runs spec pipeline fallback chain, uploads markdown, and falls back to data URI on upload failure', async () => {
    const modelsTried: string[] = []
    const llm: LlmChatPort = {
      complete: vi.fn(async (req) => {
        modelsTried.push(req.model)
        if (req.model !== 'codestral-latest') {
          throw Object.assign(new Error('Mistral API error (404): retired'), { statusCode: 404 })
        }
        return {
          content: '# Realtime Chat Architecture\n\n## Overview\nWebSocket mesh.',
          toolCalls: [],
        }
      }),
    }

    const nodes = [{ id: 'ws', data: { label: 'WS Gateway', shape: 'pill', color: 'teal' } }]
    const edges = [{ id: 'e1', source: 'ws', target: 'ws', data: { label: 'loop' } }]

    const uploaded = await runSpecPipeline(
      { nodes, edges, specId: 'spec-1' },
      {
        llm,
        uploadSpec: async () => 'https://demo.blob.vercel-storage.com/specs/p1/spec-1.md',
      }
    )
    expect(modelsTried).toEqual(['ministral-14b-latest', 'ministral-8b-latest', 'codestral-latest'])
    expect(uploaded.title).toBe('Realtime Chat Architecture')
    expect(uploaded.filePath).toBe('https://demo.blob.vercel-storage.com/specs/p1/spec-1.md')

    const fallbackUri = await runSpecPipeline(
      { nodes, edges, specId: 'spec-2' },
      {
        llm: null,
        uploadSpec: async () => {
          throw new Error('Upload down')
        },
      }
    )
    expect(fallbackUri.filePath.startsWith('data:text/markdown;charset=utf-8,')).toBe(true)
    expect(fallbackUri.title).toContain('Architecture Specification')
  })
})
