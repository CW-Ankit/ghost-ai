import { describe, it, expect } from 'vitest'
import {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  MISTRAL_CANVAS_TOOLS,
  executeCanvasToolCall,
  getEffortConfig,
  serializeGraphCompact,
} from './aiTools'

describe('Mistral AI Canvas Tools & Compact Context', () => {
  it('keeps system prompts compact to conserve API tokens', () => {
    expect(ARCHITECT_SYSTEM_PROMPT.length).toBeLessThan(1500)
    expect(COMPACT_SPEC_SYSTEM_PROMPT.length).toBeLessThan(900)
    expect(MISTRAL_CANVAS_TOOLS.length).toBe(9)
  })

  it('serializes graphs into compact DSL (~60-75% smaller than JSON)', () => {
    const nodes = [
      { id: 'gw', position: { x: 100, y: 100 }, data: { label: 'API Gateway', shape: 'diamond', color: 'blue' } },
      { id: 'db', position: { x: 100, y: 260 }, data: { label: 'Postgres', shape: 'cylinder', color: 'green', locked: true } },
    ]
    const edges = [
      { id: 'e1', source: 'gw', target: 'db', data: { label: 'SQL', lineStyle: 'dashed' } },
    ]

    const compact = serializeGraphCompact(nodes, edges)
    const prettyJson = JSON.stringify({ nodes, edges }, null, 2)

    expect(compact).toContain('NODES(2):')
    expect(compact).toContain('gw|API Gateway|diamond|blue|100,100')
    expect(compact).toContain('db|Postgres|cylinder|green|100,260|locked')
    expect(compact).toContain('EDGES(1):')
    expect(compact).toContain('e1|gw->db|SQL|dashed')
    expect(compact.length).toBeLessThan(prettyJson.length * 0.5)
  })

  it('maps effort levels to token budgets and temperatures', () => {
    // Low must be large enough for a full tool-call JSON plus reasoning tokens (B3).
    expect(getEffortConfig('Low').maxTokens).toBe(3072)
    expect(getEffortConfig('Medium').maxTokens).toBe(4096)
    expect(getEffortConfig('High').maxTokens).toBe(5120)
    expect(getEffortConfig('Extra').maxTokens).toBe(6144)
    expect(getEffortConfig('Max').maxTokens).toBe(8000)
  })

  it('executes set_architecture, add_nodes, update_nodes, connect_nodes, remove_nodes, annotate_canvas, and auto_layout', () => {
    // 1. set_architecture
    const setRes = executeCanvasToolCall(
      { nodes: [], edges: [] },
      'set_architecture',
      {
        summary: 'Created base API + DB',
        nodes: [
          { id: 'api', label: 'API', shape: 'diamond', color: 'blue', x: 100, y: 100 },
          { id: 'db', label: 'DB', shape: 'cylinder', color: 'green', x: 100, y: 260 },
        ],
        edges: [{ id: 'e1', source: 'api', target: 'db', label: 'Query' }],
      },
      0
    )
    expect(setRes.state.nodes).toHaveLength(2)
    expect(setRes.state.edges).toHaveLength(1)
    expect(setRes.step.status).toBe('done')

    // 2. add_nodes
    const addRes = executeCanvasToolCall(
      setRes.state,
      'add_nodes',
      {
        nodes: [
          { id: 'cache', label: 'Redis', shape: 'cylinder', color: 'red', x: 360, y: 260 },
        ],
      },
      1
    )
    expect(addRes.state.nodes).toHaveLength(3)

    // 3. connect_nodes
    const connRes = executeCanvasToolCall(
      addRes.state,
      'connect_nodes',
      {
        edges: [
          { id: 'e2', source: 'api', target: 'cache', label: 'Cache', lineStyle: 'dashed', arrowType: 'both' },
        ],
      },
      2
    )
    expect(connRes.state.edges).toHaveLength(2)
    expect(connRes.state.edges[1].data.lineStyle).toBe('dashed')
    expect(connRes.state.edges[1].data.arrowType).toBe('both')

    // 4. update_nodes
    const updRes = executeCanvasToolCall(
      connRes.state,
      'update_nodes',
      { updates: [{ id: 'cache', label: 'Redis Cluster', fontSize: 'lg', locked: true }] },
      3
    )
    const cacheNode = updRes.state.nodes.find((n) => n.id === 'cache')!
    expect(cacheNode.data.label).toBe('Redis Cluster')
    expect(cacheNode.data.fontSize).toBe('lg')
    expect(cacheNode.data.locked).toBe(true)

    // 5. annotate_canvas
    const noteRes = executeCanvasToolCall(
      updRes.state,
      'annotate_canvas',
      { id: 'tier-1', label: 'Data Layer', x: 50, y: 220, color: 'teal' },
      4
    )
    const noteNode = noteRes.state.nodes.find((n) => n.id === 'tier-1')!
    expect(noteNode.type).toBe('textNode')
    expect(noteNode.data.shape).toBe('text')
    expect(noteNode.data.borderStyle).toBe('none')

    // 6. auto_layout
    const layoutRes = executeCanvasToolCall(noteRes.state, 'auto_layout', { direction: 'LR' }, 5)
    expect(layoutRes.state.nodes).toHaveLength(4)
    expect(layoutRes.step.label).toContain('LR')

    // 7. remove_nodes (also prunes edges)
    const remRes = executeCanvasToolCall(layoutRes.state, 'remove_nodes', { nodeIds: ['cache'] }, 6)
    expect(remRes.state.nodes).toHaveLength(3)
    expect(remRes.state.edges).toHaveLength(1)
  })
})
