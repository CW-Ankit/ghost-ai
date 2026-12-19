import { describe, it, expect } from 'vitest'
import {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  CF_CANVAS_TOOLS,
  executeCanvasToolCall,
  getEffortConfig,
  serializeGraphCompact,
} from './aiTools'

describe('Cloudflare Workers AI Canvas Tools & Compact Context', () => {
  it('keeps system prompts compact to conserve API tokens', () => {
    expect(ARCHITECT_SYSTEM_PROMPT.length).toBeLessThan(1500)
    expect(COMPACT_SPEC_SYSTEM_PROMPT.length).toBeLessThan(900)
    expect(CF_CANVAS_TOOLS.length).toBe(9)
  })

  it('serializes graphs into compact DSL (~60-75% smaller than JSON)', () => {
    const nodes = [
      {
        id: 'gw',
        position: { x: 100, y: 100 },
        data: { label: 'API Gateway', shape: 'diamond', color: 'blue' },
      },
      {
        id: 'db',
        position: { x: 100, y: 260 },
        data: { label: 'Postgres', shape: 'cylinder', color: 'green', locked: true },
      },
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

  it('maps effort levels to token budgets, temperatures, and thinking mode', () => {
    // Low must be large enough for a full tool-call JSON plus reasoning tokens (B3).
    expect(getEffortConfig('Low').maxTokens).toBe(3072)
    expect(getEffortConfig('Low').enableThinking).toBe(false)
    expect(getEffortConfig('Medium').maxTokens).toBe(4096)
    expect(getEffortConfig('Medium').enableThinking).toBe(false)
    expect(getEffortConfig('High').maxTokens).toBe(5120)
    expect(getEffortConfig('High').enableThinking).toBe(true)
    expect(getEffortConfig('Extra').maxTokens).toBe(6144)
    expect(getEffortConfig('Extra').enableThinking).toBe(true)
    expect(getEffortConfig('Max').maxTokens).toBe(8000)
    expect(getEffortConfig('Max').enableThinking).toBe(true)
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
        nodes: [{ id: 'cache', label: 'Redis', shape: 'cylinder', color: 'red', x: 360, y: 260 }],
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
          {
            id: 'e2',
            source: 'api',
            target: 'cache',
            label: 'Cache',
            lineStyle: 'dashed',
            arrowType: 'both',
          },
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

  it('supports full canvas style parity, opacity percentage normalization, and frame enclosure', () => {
    const res = executeCanvasToolCall(
      { nodes: [], edges: [] },
      'set_architecture',
      {
        nodes: [
          {
            id: 'vpc',
            label: 'Core VPC',
            shape: 'frame',
            color: 'teal',
            x: 0,
            y: 0,
            encloseIds: ['api', 'db'],
            fillStyle: 'hachure',
            roughness: 2,
          },
          {
            id: 'api',
            label: 'API Service',
            shape: 'pill',
            color: 'blue',
            x: 100,
            y: 120,
            fillStyle: 'cross-hatch',
            roundness: 'sharp',
            textAlign: 'left',
            opacity: 0.75,
          },
          {
            id: 'db',
            label: 'Postgres',
            shape: 'cylinder',
            color: 'green',
            x: 400,
            y: 120,
            opacity: 85,
          },
        ],
        edges: [
          {
            id: 'e1',
            source: 'api',
            target: 'db',
            label: 'SQL',
            lineType: 'bezier',
            arrowType: 'dot',
            animated: true,
            strokeColor: 'teal',
            strokeWidth: 2.5,
          },
        ],
      },
      0
    )

    const vpc = res.state.nodes.find((n) => n.id === 'vpc')!
    const api = res.state.nodes.find((n) => n.id === 'api')!
    const edge = res.state.edges[0]

    expect(vpc.type).toBe('frameNode')
    expect(vpc.zIndex).toBe(-10)
    expect(vpc.data.borderStyle).toBe('dashed')
    expect(vpc.data.fillStyle).toBe('hachure')
    expect(vpc.data.roughness).toBe(2)
    // Frame wraps api (x=100..250) and db (x=400..550)
    expect(vpc.position!.x).toBeLessThan(100)
    expect(vpc.style!.width as number).toBeGreaterThan(450)

    expect(api.data.opacity).toBe(75)
    expect(api.data.textAlign).toBe('left')
    expect(api.data.roundness).toBe('sharp')

    // Horizontally spaced nodes auto-resolve to right-source -> left-target
    expect(edge.sourceHandle).toBe('right-source')
    expect(edge.targetHandle).toBe('left-target')
    expect(edge.data.lineType).toBe('bezier')
    expect(edge.data.arrowType).toBe('dot')
    expect(edge.data.animated).toBe(true)
    expect(edge.data.strokeColor).toBe('#00c8d4')
    expect(edge.data.strokeWidth).toBe(2.5)
  })

  it('protects locked nodes unless explicitly unlocked or forced, and supports edge reversal & none arrowType', () => {
    const initial = executeCanvasToolCall(
      { nodes: [], edges: [] },
      'set_architecture',
      {
        nodes: [
          { id: 'a', label: 'A', shape: 'rectangle', color: 'blue', x: 100, y: 100, locked: true },
          { id: 'b', label: 'B', shape: 'rectangle', color: 'green', x: 400, y: 100 },
        ],
        edges: [{ id: 'e1', source: 'a', target: 'b', label: 'Calls' }],
      },
      0
    ).state

    // Update locked node without unlocking -> skipped
    const skippedUpd = executeCanvasToolCall(
      initial,
      'update_nodes',
      { updates: [{ id: 'a', label: 'Hacked' }] },
      1
    )
    expect(skippedUpd.step.status).toBe('failed')
    expect(skippedUpd.state.nodes.find((n) => n.id === 'a')!.data.label).toBe('A')

    // Remove locked node with respectLocked -> skipped
    const skippedRem = executeCanvasToolCall(
      initial,
      'remove_nodes',
      { nodeIds: ['a'], respectLocked: true },
      2
    )
    expect(skippedRem.step.status).toBe('failed')
    expect(skippedRem.state.nodes).toHaveLength(2)

    // Reverse edge and clear arrowhead
    const edgeUpd = executeCanvasToolCall(
      initial,
      'update_edges',
      { updates: [{ id: 'e1', reverse: true, arrowType: 'none', animated: true }] },
      3
    )
    expect(edgeUpd.state.edges[0].source).toBe('b')
    expect(edgeUpd.state.edges[0].target).toBe('a')
    expect(edgeUpd.state.edges[0].markerEnd).toBeUndefined()
    expect(edgeUpd.state.edges[0].data.arrowType).toBe('none')
    expect(edgeUpd.state.edges[0].data.animated).toBe(true)
  })

  it('avoids node overlap in add_nodes, supports align/distribute in auto_layout, and serializes selection state', () => {
    const base = executeCanvasToolCall(
      { nodes: [], edges: [] },
      'set_architecture',
      {
        nodes: [
          { id: 'n1', label: 'Ingress', shape: 'diamond', color: 'blue', x: 100, y: 100 },
          { id: 'n2', label: 'Worker', shape: 'pill', color: 'purple', x: 100, y: 260 },
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'Queue', animated: true }],
      },
      0
    ).state

    // Adding n3 at the exact same coordinates as n1 nudges it to a non-overlapping spot
    const added = executeCanvasToolCall(
      base,
      'add_nodes',
      { nodes: [{ id: 'n3', label: 'Cache', shape: 'cylinder', color: 'red', x: 100, y: 100 }] },
      1
    )
    const n3 = added.state.nodes.find((n) => n.id === 'n3')!
    expect(n3.position!.x !== 100 || n3.position!.y !== 100).toBe(true)

    // Align n1, n2, n3 to top and distribute horizontally
    const aligned = executeCanvasToolCall(
      added.state,
      'auto_layout',
      { nodeIds: ['n1', 'n2', 'n3'], align: 'top' },
      2
    )
    expect(aligned.state.nodes.every((n) => n.position!.y === 100)).toBe(true)

    const compact = serializeGraphCompact(aligned.state.nodes, aligned.state.edges, {
      selectedNodeIds: ['n1'],
      selectedEdgeIds: ['e1'],
    })
    expect(compact).toContain('selected')
    expect(compact).toContain('flow')
  })

  it('syncs palette strokeColor and top-level width/height in update_nodes, and anchors unpositioned additions to viewportCenter', () => {
    const state = {
      nodes: [
        {
          id: 'api',
          type: 'canvasNode',
          position: { x: 100, y: 100 },
          style: { width: 160, height: 76 },
          width: 160,
          height: 76,
          data: { label: 'API', shape: 'rectangle', color: 'blue', strokeColor: '#52A8FF' },
        },
        {
          id: 'note',
          type: 'textNode',
          position: { x: 100, y: 240 },
          style: { width: 160 },
          data: { label: 'Title', shape: 'text', color: 'blue', strokeColor: '#8ec8ff' },
        },
      ],
      edges: [],
    }

    const updated = executeCanvasToolCall(
      state,
      'update_nodes',
      {
        updates: [
          { id: 'api', color: 'green', width: 280 },
          { id: 'note', color: 'teal', width: 240 },
        ],
      },
      0
    )
    const apiNode = updated.state.nodes.find((n) => n.id === 'api')!
    const noteNode = updated.state.nodes.find((n) => n.id === 'note')!
    expect(apiNode.data.color).toBe('green')
    expect(apiNode.data.strokeColor).toBe('#62C073')
    expect(apiNode.width).toBe(280)
    expect(apiNode.style?.width).toBe(280)
    expect(noteNode.data.strokeColor).toBe('#5ce6ef')
    expect(noteNode.width).toBe(240)
    expect(noteNode.style?.width).toBe(240)

    const addedAtVp = executeCanvasToolCall(
      updated.state,
      'add_nodes',
      { nodes: [{ id: 'redis', label: 'Redis', shape: 'cylinder', color: 'red' }] },
      1,
      { viewportCenter: { x: 1200, y: 800 } }
    )
    const redis = addedAtVp.state.nodes.find((n) => n.id === 'redis')!
    expect(redis.position!.x).toBeGreaterThan(1000)
    expect(redis.position!.y).toBeGreaterThan(700)

    const annotatedAtVp = executeCanvasToolCall(
      addedAtVp.state,
      'annotate_canvas',
      { id: 'vp-note', label: 'Cache Tier' },
      2,
      { viewportCenter: { x: 1200, y: 800 } }
    )
    const vpNote = annotatedAtVp.state.nodes.find((n) => n.id === 'vp-note')!
    expect(vpNote.position!.x).toBeGreaterThan(1000)
    expect(vpNote.position!.y).toBeGreaterThan(700)
  })

  it('prevents wide-node overlaps in auto_layout, anchors subset layout, excludes frames from global align, and guards update_edges self-loops', () => {
    const state = {
      nodes: [
        {
          id: 'frame-1',
          type: 'frameNode',
          position: { x: 40, y: 40 },
          style: { width: 500, height: 300 },
          width: 500,
          height: 300,
          data: { label: 'Tier', shape: 'frame', color: 'teal' },
        },
        {
          id: 'wide',
          type: 'canvasNode',
          position: { x: 600, y: 500 },
          style: { width: 340, height: 80 },
          width: 340,
          height: 80,
          data: { label: 'Wide Gateway', shape: 'rectangle', color: 'blue' },
        },
        {
          id: 'svc',
          type: 'canvasNode',
          position: { x: 650, y: 620 },
          style: { width: 160, height: 76 },
          width: 160,
          height: 76,
          data: { label: 'Core Service', shape: 'pill', color: 'green' },
        },
        {
          id: 'db',
          type: 'canvasNode',
          position: { x: 100, y: 100 },
          style: { width: 150, height: 70 },
          width: 150,
          height: 70,
          data: { label: 'Postgres', shape: 'cylinder', color: 'green' },
        },
      ],
      edges: [
        { id: 'e1', source: 'wide', target: 'svc', data: { label: 'HTTP' } },
        { id: 'e2', source: 'svc', target: 'db', data: { label: 'SQL' } },
      ],
    }

    // Global align without nodeIds must not move frame-1
    const aligned = executeCanvasToolCall(state, 'auto_layout', { align: 'left' }, 0)
    expect(aligned.state.nodes.find((n) => n.id === 'frame-1')!.position!.x).toBe(40)

    // Subset layout keeps wide/svc anchored near (600, 500) instead of teleporting to (100, 100)
    const subsetLaid = executeCanvasToolCall(
      state,
      'auto_layout',
      { direction: 'LR', nodeIds: ['wide', 'svc'] },
      1
    )
    const wide = subsetLaid.state.nodes.find((n) => n.id === 'wide')!
    const svc = subsetLaid.state.nodes.find((n) => n.id === 'svc')!
    expect(wide.position!.x).toBe(600)
    expect(svc.position!.x).toBeGreaterThanOrEqual((wide.position?.x ?? 0) + 340 + 100)

    // update_edges rejects self-loop rewiring and refreshes handles when endpoint changes
    const selfLoopAttempt = executeCanvasToolCall(
      state,
      'update_edges',
      { updates: [{ id: 'e1', source: 'svc' }] },
      2
    )
    expect(selfLoopAttempt.step.status).toBe('failed')
    expect(selfLoopAttempt.state.edges[0].source).toBe('wide')

    const rewired = executeCanvasToolCall(
      state,
      'update_edges',
      { updates: [{ id: 'e1', target: 'db' }] },
      3
    )
    expect(rewired.state.edges[0].target).toBe('db')
    expect(rewired.state.edges[0].sourceHandle).toBe('left-source')
    expect(rewired.state.edges[0].targetHandle).toBe('right-target')
  })
})
