export const VALID_SHAPES = new Set([
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'text',
  'freehand',
])

export const VALID_COLORS = new Set([
  'default',
  'blue',
  'purple',
  'orange',
  'red',
  'pink',
  'green',
  'teal',
])

export const VALID_LINE_STYLES = new Set(['solid', 'dashed', 'dotted'])
export const VALID_LINE_TYPES = new Set(['smooth', 'straight', 'bezier', 'step'])
export const VALID_ARROW_TYPES = new Set(['arrow', 'open', 'dot', 'none', 'both'])
export const VALID_FONT_SIZES = new Set(['sm', 'md', 'lg'])
export const VALID_TEXT_ALIGNS = new Set(['left', 'center', 'right'])
export const VALID_BORDER_STYLES = new Set(['solid', 'dashed', 'dotted', 'none'])

export interface CanvasToolStep {
  id: string
  tool: string
  label: string
  status: 'done' | 'failed'
  detail?: string
}

export interface CanvasGraphState {
  nodes: any[]
  edges: any[]
}

export function normalizeHandle(handle: string | undefined, kind: 'source' | 'target'): string {
  const defaultSide = kind === 'source' ? 'bottom' : 'top'
  if (!handle) return `${defaultSide}-${kind}`
  if (handle.endsWith('-source') || handle.endsWith('-target')) return handle
  if (handle === 'top' || handle === 'bottom' || handle === 'left' || handle === 'right') {
    return `${handle}-${kind}`
  }
  return `${defaultSide}-${kind}`
}

function getNodeTypeForShape(shape: string): string {
  if (shape === 'text') return 'textNode'
  if (shape === 'freehand') return 'freehandNode'
  return 'canvasNode'
}

export function normalizeNode(raw: any, index: number): any {
  const shape = VALID_SHAPES.has(raw?.shape) ? raw.shape : 'rectangle'
  const color = VALID_COLORS.has(raw?.color) ? raw.color : 'default'
  const x =
    typeof raw?.position?.x === 'number'
      ? Math.round(raw.position.x)
      : typeof raw?.x === 'number'
        ? Math.round(raw.x)
        : 100 + (index % 4) * 280
  const y =
    typeof raw?.position?.y === 'number'
      ? Math.round(raw.position.y)
      : typeof raw?.y === 'number'
        ? Math.round(raw.y)
        : 100 + Math.floor(index / 4) * 170

  const data: Record<string, any> = {
    label: String(raw?.label || raw?.data?.label || 'Untitled').slice(0, 120),
    shape,
    color,
  }

  if (VALID_FONT_SIZES.has(raw?.fontSize)) data.fontSize = raw.fontSize
  if (VALID_TEXT_ALIGNS.has(raw?.textAlign)) data.textAlign = raw.textAlign
  if (VALID_BORDER_STYLES.has(raw?.borderStyle)) data.borderStyle = raw.borderStyle
  if (typeof raw?.opacity === 'number') data.opacity = Math.max(0.1, Math.min(1, raw.opacity))
  if (typeof raw?.locked === 'boolean') data.locked = raw.locked

  return {
    id: String(raw?.id || `node-${index}-${Date.now()}`),
    type: getNodeTypeForShape(shape),
    position: { x, y },
    data,
  }
}

export function normalizeEdge(raw: any, index: number): any {
  const arrowType = VALID_ARROW_TYPES.has(raw?.arrowType) ? raw.arrowType : 'arrow'
  const data: Record<string, any> = {
    label: raw?.label ? String(raw.label).slice(0, 80) : '',
  }

  if (VALID_LINE_STYLES.has(raw?.lineStyle)) data.lineStyle = raw.lineStyle
  if (VALID_LINE_TYPES.has(raw?.lineType)) data.lineType = raw.lineType
  if (arrowType !== 'arrow') data.arrowType = arrowType
  if (typeof raw?.strokeColor === 'string' && raw.strokeColor.trim()) {
    data.strokeColor = raw.strokeColor.trim()
  }

  return {
    id: String(raw?.id || `edge-${index}-${Date.now()}`),
    source: String(raw?.source || ''),
    target: String(raw?.target || ''),
    sourceHandle: normalizeHandle(raw?.sourceHandle, 'source'),
    targetHandle: normalizeHandle(raw?.targetHandle, 'target'),
    type: 'canvasEdge',
    markerEnd: arrowType === 'none' ? undefined : { type: 'arrowclosed' },
    data,
  }
}

/**
 * Compact DSL serialization (~70% fewer tokens than pretty-printed JSON)
 * to conserve Mistral context window and API rate limits.
 */
export function serializeGraphCompact(nodes: any[], edges: any[]): string {
  const nodeLines = (nodes || []).map((n: any) => {
    const label = String(n.data?.label || n.label || 'Untitled').replace(/\|/g, '/')
    const shape = n.data?.shape || 'rectangle'
    const color = n.data?.color || 'default'
    const x = Math.round(n.position?.x ?? 0)
    const y = Math.round(n.position?.y ?? 0)
    const extras: string[] = []
    if (n.data?.fontSize && n.data.fontSize !== 'md') extras.push(`fs:${n.data.fontSize}`)
    if (n.data?.borderStyle && n.data.borderStyle !== 'solid') extras.push(`bd:${n.data.borderStyle}`)
    if (n.data?.locked) extras.push('locked')
    const extraStr = extras.length > 0 ? `|${extras.join(',')}` : ''
    return `${n.id}|${label}|${shape}|${color}|${x},${y}${extraStr}`
  })

  const edgeLines = (edges || []).map((e: any) => {
    const label = String(e.data?.label || e.label || '').replace(/\|/g, '/')
    const style = e.data?.lineStyle && e.data.lineStyle !== 'solid' ? `|${e.data.lineStyle}` : ''
    const arrow = e.data?.arrowType && e.data.arrowType !== 'arrow' ? `|${e.data.arrowType}` : ''
    return `${e.id}|${e.source}->${e.target}|${label}${style}${arrow}`
  })

  return `NODES(${nodeLines.length}):\n${nodeLines.join('\n')}\nEDGES(${edgeLines.length}):\n${edgeLines.join('\n')}`
}

/**
 * Ultra-compact system prompt (~290 tokens) for Mistral Architect with Canvas Tools.
 */
export const ARCHITECT_SYSTEM_PROMPT = `You are Ghost AI, a senior system architect operating a live collaborative canvas via tools.
SHAPES: rectangle(service/module), diamond(gateway/router/decision), circle(event/trigger/client), pill(microservice/worker), cylinder(db/cache/storage), hexagon(external/3p API), text(section header/note).
COLORS: default(neutral), blue(API/network), purple(AI/compute), orange(queue/events), red(monitoring/alerts), pink(frontend/UI), green(DB/storage), teal(infra/DevOps).
EDGES: lineStyle=solid|dashed(async)|dotted(optional), lineType=smooth|straight|bezier|step, arrowType=arrow|open|both|none.
LAYOUT: Space nodes >=260px X, >=160px Y from (100,100). Flow top-to-bottom (bottom-source->top-target) or left-to-right (right-source->left-target). Never overlap nodes.
RULES:
- On an empty canvas or explicit reset, call set_architecture (6-14 well-connected nodes).
- On an existing canvas, prefer targeted tools (add_nodes, update_nodes, remove_nodes, connect_nodes, update_edges, remove_edges, annotate_canvas, auto_layout) to preserve existing IDs and positions.
- Keep node labels concise (2-5 words). Connect every non-text node.
- For general questions (e.g. "what can you do?" or explaining the diagram), reply concisely in plain text without calling tools.
- After calling tools, write a crisp 1-2 sentence summary of the architecture changes.`

/**
 * Ultra-compact system prompt (~170 tokens) for Mistral Technical Spec generation.
 */
export const COMPACT_SPEC_SYSTEM_PROMPT = `You are Ghost AI, a principal systems architect. Generate a production-grade Markdown technical specification from the architecture graph.
Include:
1. Executive Overview (purpose, architecture pattern)
2. System Components (Markdown table: Component, Role, Recommended Stack, Scaling)
3. Data Flow & Protocols (sync/async paths, payloads, contracts)
4. Infrastructure & HA (deployment, replication, failover)
5. Security & Zero-Trust (authN/authZ, TLS/mTLS, secrets, encryption)
6. Observability & SLAs (P95 latency, availability target, metrics, tracing)
Be concrete and specific to the components in the graph. Output ONLY raw Markdown.`

export function getEffortConfig(effort?: string): {
  maxTokens: number
  temperature: number
  detailHint: string
} {
  switch (effort) {
    case 'Low':
      return { maxTokens: 1200, temperature: 0.35, detailHint: 'Keep it minimal and essential (4-7 nodes).' }
    case 'High':
      return { maxTokens: 3000, temperature: 0.5, detailHint: 'Include observability, caching, and resilience layers.' }
    case 'Extra':
    case 'Max':
      return {
        maxTokens: 4096,
        temperature: 0.55,
        detailHint: 'Design a thorough production topology with tier annotations, async flows, security boundaries, and observability.',
      }
    case 'Medium':
    default:
      return { maxTokens: 2048, temperature: 0.45, detailHint: '' }
  }
}

export const MISTRAL_CANVAS_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'set_architecture',
      description: 'Create or replace the full canvas architecture with nodes and edges.',
      parameters: {
        type: 'object',
        required: ['nodes', 'edges'],
        properties: {
          summary: { type: 'string', description: 'Short 1-sentence summary' },
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'label', 'shape', 'color', 'x', 'y'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon', 'text'] },
                color: { type: 'string', enum: ['default', 'blue', 'purple', 'orange', 'red', 'pink', 'green', 'teal'] },
                x: { type: 'number' },
                y: { type: 'number' },
                fontSize: { type: 'string', enum: ['sm', 'md', 'lg'] },
                borderStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted', 'none'] },
              },
            },
          },
          edges: {
            type: 'array',
            items: {
              type: 'object',
              required: ['source', 'target'],
              properties: {
                id: { type: 'string' },
                source: { type: 'string' },
                target: { type: 'string' },
                sourceHandle: { type: 'string', enum: ['top-source', 'bottom-source', 'left-source', 'right-source'] },
                targetHandle: { type: 'string', enum: ['top-target', 'bottom-target', 'left-target', 'right-target'] },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted'] },
                arrowType: { type: 'string', enum: ['arrow', 'open', 'both', 'none'] },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'add_nodes',
      description: 'Add new nodes to the existing canvas without removing existing ones.',
      parameters: {
        type: 'object',
        required: ['nodes'],
        properties: {
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'label', 'shape', 'color', 'x', 'y'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon', 'text'] },
                color: { type: 'string', enum: ['default', 'blue', 'purple', 'orange', 'red', 'pink', 'green', 'teal'] },
                x: { type: 'number' },
                y: { type: 'number' },
                fontSize: { type: 'string', enum: ['sm', 'md', 'lg'] },
                borderStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted', 'none'] },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_nodes',
      description: 'Update properties or positions of existing nodes by id.',
      parameters: {
        type: 'object',
        required: ['updates'],
        properties: {
          updates: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon', 'text'] },
                color: { type: 'string', enum: ['default', 'blue', 'purple', 'orange', 'red', 'pink', 'green', 'teal'] },
                x: { type: 'number' },
                y: { type: 'number' },
                fontSize: { type: 'string', enum: ['sm', 'md', 'lg'] },
                borderStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted', 'none'] },
                locked: { type: 'boolean' },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'remove_nodes',
      description: 'Remove nodes by id and prune their connected edges.',
      parameters: {
        type: 'object',
        required: ['nodeIds'],
        properties: {
          nodeIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'connect_nodes',
      description: 'Add new edges between nodes.',
      parameters: {
        type: 'object',
        required: ['edges'],
        properties: {
          edges: {
            type: 'array',
            items: {
              type: 'object',
              required: ['source', 'target'],
              properties: {
                id: { type: 'string' },
                source: { type: 'string' },
                target: { type: 'string' },
                sourceHandle: { type: 'string', enum: ['top-source', 'bottom-source', 'left-source', 'right-source'] },
                targetHandle: { type: 'string', enum: ['top-target', 'bottom-target', 'left-target', 'right-target'] },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted'] },
                lineType: { type: 'string', enum: ['smooth', 'straight', 'bezier', 'step'] },
                arrowType: { type: 'string', enum: ['arrow', 'open', 'both', 'none'] },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_edges',
      description: 'Update existing edges by id.',
      parameters: {
        type: 'object',
        required: ['updates'],
        properties: {
          updates: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: ['solid', 'dashed', 'dotted'] },
                lineType: { type: 'string', enum: ['smooth', 'straight', 'bezier', 'step'] },
                arrowType: { type: 'string', enum: ['arrow', 'open', 'both', 'none'] },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'remove_edges',
      description: 'Remove edges by id.',
      parameters: {
        type: 'object',
        required: ['edgeIds'],
        properties: {
          edgeIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'annotate_canvas',
      description: 'Add a text annotation or tier header node on the canvas.',
      parameters: {
        type: 'object',
        required: ['label', 'x', 'y'],
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          color: { type: 'string', enum: ['default', 'blue', 'purple', 'orange', 'red', 'pink', 'green', 'teal'] },
          fontSize: { type: 'string', enum: ['sm', 'md', 'lg'] },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'auto_layout',
      description: 'Organize all current nodes into a clean non-overlapping layered grid.',
      parameters: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['TB', 'LR'] },
        },
      },
    },
  },
]

function computeLayeredLayout(nodes: any[], edges: any[], direction: 'TB' | 'LR' = 'TB'): any[] {
  if (nodes.length === 0) return nodes
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const n of nodes) {
    inDegree.set(n.id, 0)
    adj.set(n.id, [])
  }
  for (const e of edges) {
    if (inDegree.has(e.target) && adj.has(e.source)) {
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1)
      adj.get(e.source)!.push(e.target)
    }
  }

  const level = new Map<string, number>()
  const queue: string[] = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      level.set(id, 0)
      queue.push(id)
    }
  }
  while (queue.length > 0) {
    const curr = queue.shift()!
    const currLvl = level.get(curr) || 0
    for (const next of adj.get(curr) || []) {
      if (!level.has(next) || (level.get(next) || 0) < currLvl + 1) {
        level.set(next, currLvl + 1)
        queue.push(next)
      }
    }
  }

  const layers = new Map<number, any[]>()
  for (const n of nodes) {
    const lvl = level.get(n.id) ?? 0
    if (!layers.has(lvl)) layers.set(lvl, [])
    layers.get(lvl)!.push(n)
  }

  const xGap = 280
  const yGap = 170
  const sortedLevels = Array.from(layers.keys()).sort((a, b) => a - b)
  const positioned = new Map<string, { x: number; y: number }>()

  for (const lvl of sortedLevels) {
    const row = layers.get(lvl)!
    row.forEach((n, idx) => {
      const pos =
        direction === 'LR'
          ? { x: 100 + lvl * xGap, y: 100 + idx * yGap }
          : { x: 100 + idx * xGap, y: 100 + lvl * yGap }
      positioned.set(n.id, pos)
    })
  }

  return nodes.map((n) => ({
    ...n,
    position: positioned.get(n.id) || n.position,
  }))
}

export function executeCanvasToolCall(
  state: CanvasGraphState,
  toolName: string,
  rawArgs: unknown,
  stepIndex: number
): { state: CanvasGraphState; step: CanvasToolStep; output: string; summary?: string } {
  const args = (typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs || {}) as Record<string, any>
  let nodes = [...state.nodes]
  let edges = [...state.edges]
  const stepId = `step-${stepIndex}-${toolName}`

  switch (toolName) {
    case 'set_architecture': {
      const rawNodes = Array.isArray(args.nodes) ? args.nodes : []
      const rawEdges = Array.isArray(args.edges) ? args.edges : []
      nodes = rawNodes.map((n, i) => normalizeNode(n, i))
      edges = rawEdges.map((e, i) => normalizeEdge(e, i))
      const label = `Built ${nodes.length} nodes & ${edges.length} connections`
      return {
        state: { nodes, edges },
        step: { id: stepId, tool: toolName, label, status: 'done' },
        output: JSON.stringify({ ok: true, nodes: nodes.length, edges: edges.length }),
        summary: typeof args.summary === 'string' ? args.summary : undefined,
      }
    }

    case 'add_nodes': {
      const incoming = Array.isArray(args.nodes) ? args.nodes : []
      const existingIds = new Set(nodes.map((n) => n.id))
      let addedCount = 0
      for (let i = 0; i < incoming.length; i++) {
        const normalized = normalizeNode(incoming[i], nodes.length + i)
        if (!existingIds.has(normalized.id)) {
          nodes.push(normalized)
          existingIds.add(normalized.id)
          addedCount++
        }
      }
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Added ${addedCount} ${addedCount === 1 ? 'component' : 'components'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, added: addedCount }),
      }
    }

    case 'update_nodes': {
      const updates = Array.isArray(args.updates) ? args.updates : []
      const byId = new Map<string, any>(updates.map((u: any) => [String(u.id), u]))
      let updatedCount = 0
      nodes = nodes.map((n) => {
        const u = byId.get(n.id)
        if (!u) return n
        updatedCount++
        const nextShape = VALID_SHAPES.has(u.shape) ? u.shape : n.data?.shape || 'rectangle'
        const nextColor = VALID_COLORS.has(u.color) ? u.color : n.data?.color || 'default'
        return {
          ...n,
          type: getNodeTypeForShape(nextShape),
          position: {
            x: typeof u.x === 'number' ? Math.round(u.x) : n.position?.x ?? 100,
            y: typeof u.y === 'number' ? Math.round(u.y) : n.position?.y ?? 100,
          },
          data: {
            ...n.data,
            ...(u.label !== undefined ? { label: String(u.label).slice(0, 120) } : {}),
            shape: nextShape,
            color: nextColor,
            ...(VALID_FONT_SIZES.has(u.fontSize) ? { fontSize: u.fontSize } : {}),
            ...(VALID_BORDER_STYLES.has(u.borderStyle) ? { borderStyle: u.borderStyle } : {}),
            ...(typeof u.locked === 'boolean' ? { locked: u.locked } : {}),
          },
        }
      })
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Updated ${updatedCount} ${updatedCount === 1 ? 'component' : 'components'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, updated: updatedCount }),
      }
    }

    case 'remove_nodes': {
      const toRemove = new Set((Array.isArray(args.nodeIds) ? args.nodeIds : []).map(String))
      const before = nodes.length
      nodes = nodes.filter((n) => !toRemove.has(n.id))
      edges = edges.filter((e) => !toRemove.has(e.source) && !toRemove.has(e.target))
      const removed = before - nodes.length
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Removed ${removed} ${removed === 1 ? 'component' : 'components'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, removed }),
      }
    }

    case 'connect_nodes': {
      const incoming = Array.isArray(args.edges) ? args.edges : []
      let addedCount = 0
      for (let i = 0; i < incoming.length; i++) {
        const normalized = normalizeEdge(incoming[i], edges.length + i)
        if (normalized.source && normalized.target) {
          edges.push(normalized)
          addedCount++
        }
      }
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Wired ${addedCount} ${addedCount === 1 ? 'connection' : 'connections'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, added: addedCount }),
      }
    }

    case 'update_edges': {
      const updates = Array.isArray(args.updates) ? args.updates : []
      const byId = new Map<string, any>(updates.map((u: any) => [String(u.id), u]))
      let updatedCount = 0
      edges = edges.map((e) => {
        const u = byId.get(e.id)
        if (!u) return e
        updatedCount++
        const arrowType = VALID_ARROW_TYPES.has(u.arrowType) ? u.arrowType : e.data?.arrowType || 'arrow'
        return {
          ...e,
          markerEnd: arrowType === 'none' ? undefined : { type: 'arrowclosed' },
          data: {
            ...e.data,
            ...(u.label !== undefined ? { label: String(u.label).slice(0, 80) } : {}),
            ...(VALID_LINE_STYLES.has(u.lineStyle) ? { lineStyle: u.lineStyle } : {}),
            ...(VALID_LINE_TYPES.has(u.lineType) ? { lineType: u.lineType } : {}),
            ...(arrowType !== 'arrow' ? { arrowType } : {}),
          },
        }
      })
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Updated ${updatedCount} ${updatedCount === 1 ? 'connection' : 'connections'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, updated: updatedCount }),
      }
    }

    case 'remove_edges': {
      const toRemove = new Set((Array.isArray(args.edgeIds) ? args.edgeIds : []).map(String))
      const before = edges.length
      edges = edges.filter((e) => !toRemove.has(e.id))
      const removed = before - edges.length
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Removed ${removed} ${removed === 1 ? 'connection' : 'connections'}`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, removed }),
      }
    }

    case 'annotate_canvas': {
      const annotation = normalizeNode(
        {
          id: args.id || `note-${Date.now()}-${stepIndex}`,
          label: args.label || 'Architecture Note',
          shape: 'text',
          color: args.color || 'default',
          x: args.x ?? 100,
          y: args.y ?? 40,
          fontSize: args.fontSize || 'lg',
          borderStyle: 'none',
        },
        nodes.length
      )
      nodes.push(annotation)
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Added annotation "${annotation.data.label}"`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, id: annotation.id }),
      }
    }

    case 'auto_layout': {
      const dir = args.direction === 'LR' ? 'LR' : 'TB'
      nodes = computeLayeredLayout(nodes, edges, dir)
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Auto-arranged ${nodes.length} nodes (${dir})`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, direction: dir }),
      }
    }

    default:
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Unknown tool: ${toolName}`,
          status: 'failed',
        },
        output: JSON.stringify({ ok: false, error: `Unknown tool ${toolName}` }),
      }
  }
}
