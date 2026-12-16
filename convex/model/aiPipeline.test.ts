import { describe, it, expect, vi } from 'vitest'
import {
  createNvidiaNimLlmAdapter,
  isNimFallbackStatus,
  parseNvidiaNimChatResponse,
  resolveNimModel,
  runDesignPipeline,
  runSpecPipeline,
  stripThinkingTags,
  type LlmChatPort,
} from './aiPipeline'
import {
  DEFAULT_FAST_NIM_MODEL,
  DEFAULT_SMART_NIM_MODEL,
  DEFAULT_SPEC_NIM_MODEL,
  type NimModelSpec,
} from './nimCatalog'

const TEST_ACTIVE_MODELS: NimModelSpec[] = [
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
    modelId: 'qwen/qwen4-35b-a3b',
    name: 'Qwen4 35B',
    tag: 'Spec',
    tier: 'spec',
    supportsTools: true,
    supportsThinking: true,
    priority: 20,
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
]

describe('NVIDIA NIM AI Pipeline & Model Ports', () => {
  it('resolves NIM models and tier aliases', () => {
    expect(resolveNimModel('minimaxai/minimax-m3.1-flash', TEST_ACTIVE_MODELS)).toBe(
      'minimaxai/minimax-m3.1-flash'
    )
    expect(resolveNimModel('smart', TEST_ACTIVE_MODELS)).toBe(DEFAULT_SMART_NIM_MODEL)
    expect(resolveNimModel('fast', TEST_ACTIVE_MODELS)).toBe(DEFAULT_FAST_NIM_MODEL)
    expect(resolveNimModel('spec', TEST_ACTIVE_MODELS)).toBe(DEFAULT_SPEC_NIM_MODEL)
    expect(resolveNimModel('nim-smart', TEST_ACTIVE_MODELS)).toBe(DEFAULT_SMART_NIM_MODEL)
    expect(resolveNimModel('nim-fast', TEST_ACTIVE_MODELS)).toBe(DEFAULT_FAST_NIM_MODEL)
    expect(resolveNimModel('nim-spec', TEST_ACTIVE_MODELS)).toBe(DEFAULT_SPEC_NIM_MODEL)
    expect(resolveNimModel('unknown-model', TEST_ACTIVE_MODELS, 'fast')).toBe(
      DEFAULT_FAST_NIM_MODEL
    )
  })

  it('detects NVIDIA NIM fallback HTTP statuses from statusCode or Error messages', () => {
    const err429 = Object.assign(new Error('Rate limited'), { statusCode: 429 })
    expect(isNimFallbackStatus(err429)).toBe(true)
    expect(isNimFallbackStatus(new Error('NVIDIA NIM API error (403): forbidden'))).toBe(true)
    expect(isNimFallbackStatus(new Error('NVIDIA NIM API error (500): server error'))).toBe(false)
  })

  it('strips inline <think> reasoning tags cleanly', () => {
    expect(stripThinkingTags('<think>internal plan\nstep 1</think>\n\n# System Spec')).toBe(
      '# System Spec'
    )
    expect(stripThinkingTags('<think>truncated thinking')).toBe('')
    expect(stripThinkingTags('Plain reply')).toBe('Plain reply')
  })

  it('parses NVIDIA NIM tool calls, usage tokens, strips thinking tags, and rejects truncated responses', () => {
    expect(() =>
      parseNvidiaNimChatResponse({
        choices: [{ finish_reason: 'length', message: { content: 'partial' } }],
      })
    ).toThrow(/token limit reached/)

    const parsed = parseNvidiaNimChatResponse({
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: [{ text: '<think>deciding</think>Added cache' }],
            reasoning_content: 'hidden cot',
            tool_calls: [
              {
                id: 'tc-1',
                function: { name: 'add_nodes', arguments: '{"nodes":[]}' },
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 120, completion_tokens: 45, total_tokens: 165 },
    })
    expect(parsed.content).toBe('Added cache')
    expect(parsed.toolCalls).toHaveLength(1)
    expect(parsed.toolCalls[0].function.name).toBe('add_nodes')
    expect(parsed.usage).toEqual({ promptTokens: 120, completionTokens: 45, totalTokens: 165 })
  })

  it('sends chat_template_kwargs for thinking models and retries without it if rejected', async () => {
    const capturedBodies: Array<Record<string, unknown>> = []
    let callNum = 0
    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      callNum++
      capturedBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      if (callNum === 1) {
        return new Response(
          JSON.stringify({ detail: 'extra inputs are not permitted: chat_template_kwargs' }),
          { status: 422 }
        )
      }
      return new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'stop', message: { content: 'Ready' } }],
          usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 },
        }),
        { status: 200 }
      )
    }) as unknown as typeof fetch

    const adapter = createNvidiaNimLlmAdapter('nvapi-test', mockFetch, TEST_ACTIVE_MODELS)
    const result = await adapter.complete({
      model: DEFAULT_SMART_NIM_MODEL,
      messages: [{ role: 'user', content: 'Hi' }],
      enableThinking: true,
      toolChoice: 'any',
      tools: [
        {
          type: 'function',
          function: {
            name: 'set_architecture',
            description: 'test',
            parameters: { type: 'object', properties: {} },
          },
        },
      ],
    })

    expect(result.content).toBe('Ready')
    expect(capturedBodies).toHaveLength(2)
    expect(capturedBodies[0].chat_template_kwargs).toEqual({ enable_thinking: true })
    expect(capturedBodies[0].tool_choice).toBe('required')
    expect(capturedBodies[1].chat_template_kwargs).toBeUndefined()
  })

  it('runs offline design synthesis when no LLM adapter is configured', async () => {
    const result = await runDesignPipeline({ prompt: 'Build a RAG AI agent' }, { llm: null })
    expect(result.nodes?.length).toBeGreaterThan(0)
    expect(result.edges?.length).toBeGreaterThan(0)
    expect(result.steps[0].status).toBe('done')
    expect(result.nodes?.[0].style).toBeDefined()
    expect(result.edges?.[0].data.arrowType).toBe('arrow')
  })

  it('executes tool calls, aggregates token usage, and isolates failing tool steps', async () => {
    const llm: LlmChatPort = {
      complete: vi.fn(async () => ({
        content: '',
        usage: { promptTokens: 200, completionTokens: 80, totalTokens: 280 },
        toolCalls: [
          {
            id: 'call-1',
            function: {
              name: 'set_architecture',
              arguments: JSON.stringify({
                summary: 'Built gateway and DB',
                nodes: [
                  { id: 'gw', label: 'Gateway', shape: 'diamond', color: 'blue', x: 100, y: 100 },
                  {
                    id: 'db',
                    label: 'Postgres',
                    shape: 'cylinder',
                    color: 'green',
                    x: 360,
                    y: 100,
                  },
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

    const result = await runDesignPipeline(
      { prompt: 'Gateway + Postgres' },
      { llm, activeModels: TEST_ACTIVE_MODELS }
    )
    expect(result.nodes).toHaveLength(2)
    expect(result.edges).toHaveLength(1)
    expect(result.steps).toHaveLength(2)
    expect(result.steps[0].status).toBe('done')
    expect(result.steps[1].status).toBe('failed')
    // Round 1 + 1 self-healing retry round from the failing unknown_tool step
    expect(result.usage).toEqual({ promptTokens: 400, completionTokens: 160, totalTokens: 560 })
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

  it('retries with fast tier model on 429 and falls back to offline when exhausted', async () => {
    const modelsTried: string[] = []
    const llm: LlmChatPort = {
      complete: vi.fn(async (req) => {
        modelsTried.push(req.model)
        throw Object.assign(new Error('NVIDIA NIM API error (429): quota'), { statusCode: 429 })
      }),
    }

    const result = await runDesignPipeline(
      { prompt: 'Design an ecommerce platform', model: 'smart' },
      { llm, activeModels: TEST_ACTIVE_MODELS }
    )
    expect(modelsTried).toEqual([DEFAULT_SMART_NIM_MODEL, DEFAULT_FAST_NIM_MODEL])
    expect(result.nodes?.length).toBeGreaterThan(0)
    expect(result.summary).toContain('Used local fallback')
  })

  it('runs spec pipeline fallback chain, uploads markdown, and falls back to data URI on upload failure', async () => {
    const modelsTried: string[] = []
    const llm: LlmChatPort = {
      complete: vi.fn(async (req) => {
        modelsTried.push(req.model)
        if (req.model !== DEFAULT_FAST_NIM_MODEL) {
          throw Object.assign(new Error('NVIDIA NIM API error (404): retired'), {
            statusCode: 404,
          })
        }
        return {
          content: '# Realtime Chat Architecture\n\n## Overview\nWebSocket mesh.',
          toolCalls: [],
          usage: { promptTokens: 300, completionTokens: 150, totalTokens: 450 },
        }
      }),
    }

    const nodes = [{ id: 'ws', data: { label: 'WS Gateway', shape: 'pill', color: 'teal' } }]
    const edges = [{ id: 'e1', source: 'ws', target: 'ws', data: { label: 'loop' } }]

    const uploaded = await runSpecPipeline(
      { nodes, edges, specId: 'spec-1' },
      {
        llm,
        activeModels: TEST_ACTIVE_MODELS,
        uploadSpec: async () => 'https://demo.blob.vercel-storage.com/specs/p1/spec-1.md',
      }
    )
    expect(modelsTried).toEqual([
      DEFAULT_SPEC_NIM_MODEL,
      DEFAULT_SMART_NIM_MODEL,
      DEFAULT_FAST_NIM_MODEL,
    ])
    expect(uploaded.title).toBe('Realtime Chat Architecture')
    expect(uploaded.filePath).toBe('https://demo.blob.vercel-storage.com/specs/p1/spec-1.md')
    expect(uploaded.model).toBe(DEFAULT_FAST_NIM_MODEL)
    expect(uploaded.usage).toEqual({ promptTokens: 300, completionTokens: 150, totalTokens: 450 })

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

  it('forwards selection, viewport context, and thinking effort toggle, and supports self-healing tool retry', async () => {
    let callCount = 0
    const capturedRequests: Array<{ messages: unknown; enableThinking?: boolean }> = []
    const llm: LlmChatPort = {
      complete: vi.fn(async (req) => {
        callCount++
        capturedRequests.push({ messages: req.messages, enableThinking: req.enableThinking })
        if (callCount === 1) {
          return {
            content: '',
            toolCalls: [
              {
                id: 'bad-1',
                function: { name: 'add_nodes', arguments: '{"nodes": [' },
              },
            ],
          }
        }
        return {
          content: 'Added Redis cache connected to API.',
          toolCalls: [
            {
              id: 'good-1',
              function: {
                name: 'add_nodes',
                arguments: JSON.stringify({
                  nodes: [
                    {
                      id: 'redis',
                      label: 'Redis',
                      shape: 'cylinder',
                      color: 'red',
                      x: 400,
                      y: 100,
                    },
                  ],
                }),
              },
            },
          ],
        }
      }),
    }

    const result = await runDesignPipeline(
      {
        prompt: 'Add Redis next to selected node',
        effort: 'High',
        currentNodes: [
          {
            id: 'api',
            position: { x: 100, y: 100 },
            data: { label: 'API', shape: 'rectangle', color: 'blue' },
          },
        ],
        currentEdges: [],
        selectedNodeIds: ['api'],
        viewportCenter: { x: 250, y: 180 },
      },
      { llm, activeModels: TEST_ACTIVE_MODELS }
    )

    expect(callCount).toBe(2)
    expect(result.nodes).toHaveLength(2)
    expect(result.steps[0].status).toBe('failed')
    expect(result.steps[1].status).toBe('done')
    expect(result.summary).toBe('Added Redis cache connected to API.')
    expect(capturedRequests[0].enableThinking).toBe(true)

    const firstPrompt = JSON.stringify(capturedRequests[0].messages)
    expect(firstPrompt).toContain('SELECTED_NODES: api')
    expect(firstPrompt).toContain('VIEWPORT_CENTER: 250,180')
  })

  it('breaks cleanly when a stateless mock repeats identical failing tool calls', async () => {
    const llm: LlmChatPort = {
      complete: vi.fn(async () => ({
        content: '',
        toolCalls: [{ id: 'bad-1', function: { name: 'unknown_tool', arguments: '{}' } }],
      })),
    }

    const result = await runDesignPipeline({ prompt: 'Do something' }, { llm })
    expect(llm.complete).toHaveBeenCalledTimes(2)
    expect(result.steps).toHaveLength(1)
    expect(result.steps[0].status).toBe('failed')
  })

  it('handles offline /layout, /frame, and spec filtering for frames and freehand sketches', async () => {
    const baseNodes = [
      {
        id: 'api',
        position: { x: 400, y: 300 },
        data: { label: 'API', shape: 'rectangle', color: 'blue' },
      },
      {
        id: 'db',
        position: { x: 100, y: 100 },
        data: { label: 'DB', shape: 'cylinder', color: 'green' },
      },
      {
        id: 'doodle',
        position: { x: 0, y: 0 },
        data: { label: '', shape: 'freehand', color: 'default' },
      },
    ]
    const baseEdges = [{ id: 'e1', source: 'api', target: 'db', data: { label: 'SQL' } }]

    const framed = await runDesignPipeline(
      {
        prompt: '/frame wrap selected nodes',
        currentNodes: baseNodes,
        currentEdges: baseEdges,
        selectedNodeIds: ['api', 'db'],
      },
      { llm: null }
    )
    expect(framed.nodes?.some((n) => n.data.shape === 'frame')).toBe(true)

    const spec = await runSpecPipeline(
      { nodes: framed.nodes!, edges: framed.edges! },
      { llm: null }
    )
    expect(spec.markdown).toContain('Logical Boundaries & Tiers')
    expect(spec.markdown).not.toContain('freehand')
  })

  it('self-heals partial tool failures when one tool succeeds and another fails in the same round', async () => {
    let round = 0
    const llm: LlmChatPort = {
      complete: vi.fn(async () => {
        round++
        if (round === 1) {
          return {
            content: '',
            toolCalls: [
              {
                id: 'ok-add',
                function: {
                  name: 'add_nodes',
                  arguments: JSON.stringify({
                    nodes: [
                      {
                        id: 'redis',
                        label: 'Redis',
                        shape: 'cylinder',
                        color: 'red',
                        x: 380,
                        y: 100,
                      },
                    ],
                  }),
                },
              },
              {
                id: 'bad-conn',
                function: {
                  name: 'connect_nodes',
                  arguments: JSON.stringify({
                    edges: [{ source: 'typo-api', target: 'redis', label: 'Cache' }],
                  }),
                },
              },
            ],
          }
        }
        return {
          content: 'Added Redis and wired it to API.',
          toolCalls: [
            {
              id: 'fixed-conn',
              function: {
                name: 'connect_nodes',
                arguments: JSON.stringify({
                  edges: [{ source: 'api', target: 'redis', label: 'Cache' }],
                }),
              },
            },
          ],
        }
      }),
    }

    const result = await runDesignPipeline(
      {
        prompt: 'Add Redis and connect to API',
        currentNodes: [
          {
            id: 'api',
            position: { x: 100, y: 100 },
            data: { label: 'API', shape: 'rectangle', color: 'blue' },
          },
        ],
        currentEdges: [],
      },
      { llm }
    )

    expect(round).toBe(2)
    expect(result.nodes).toHaveLength(2)
    expect(result.edges).toHaveLength(1)
    expect(result.edges?.[0].source).toBe('api')
    expect(result.edges?.[0].target).toBe('redis')
  })

  it('applies frame enclosure and de-overlaps in JSON fallback mode, and places offline additions near viewportCenter', async () => {
    const llm: LlmChatPort = {
      complete: vi.fn(async () => ({
        content: JSON.stringify({
          summary: 'Wrapped core tier',
          nodes: [
            {
              id: 'vpc',
              label: 'Core VPC',
              shape: 'frame',
              color: 'teal',
              x: 0,
              y: 0,
              encloseIds: ['api', 'db'],
            },
            { id: 'api', label: 'API', shape: 'rectangle', color: 'blue', x: 100, y: 100 },
            { id: 'db', label: 'DB', shape: 'cylinder', color: 'green', x: 100, y: 100 },
          ],
          edges: [{ source: 'api', target: 'db', label: 'SQL' }],
        }),
        toolCalls: [],
      })),
    }

    const jsonRes = await runDesignPipeline({ prompt: 'Build API and DB in a VPC' }, { llm })
    const api = jsonRes.nodes!.find((n) => n.id === 'api')!
    const db = jsonRes.nodes!.find((n) => n.id === 'db')!
    const vpc = jsonRes.nodes!.find((n) => n.id === 'vpc')!
    expect(api.position!.x !== db.position!.x || api.position!.y !== db.position!.y).toBe(true)
    expect(vpc.style!.width as number).toBeGreaterThan(300)

    const offlineVp = await runDesignPipeline(
      {
        prompt: 'Add Redis cache',
        currentNodes: [
          {
            id: 'api',
            position: { x: 100, y: 100 },
            data: { label: 'API', shape: 'rectangle', color: 'blue' },
          },
        ],
        currentEdges: [],
        viewportCenter: { x: 900, y: 600 },
      },
      { llm: null }
    )
    const added = offlineVp.nodes!.find((n) => n.id !== 'api')!
    expect(added.position!.x).toBeGreaterThan(700)
    expect(added.position!.y).toBeGreaterThan(450)
  })
})
