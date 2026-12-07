export const VALID_SHAPES = new Set([
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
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

/** Hard bounds for canvas coordinates; non-finite values are rejected. */
export const NODE_COORD_LIMIT = 100000

export interface CanvasToolStep {
  id: string
  tool: string
  label: string
  status: 'done' | 'failed'
  detail?: string
}

/**
 * Structural view of a canvas node as produced by the AI tools or forwarded
 * from the client. Existing client nodes may omit any field, so everything
 * except `id` is optional and read defensively.
 */
export interface CanvasNodeLike {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  style?: { width?: number; height?: number }
  label?: unknown
  data: Record<string, unknown>
}

export interface CanvasEdgeLike {
  id: string
  source: string
  target: string
  sourceHandle?: string
  targetHandle?: string
  type?: string
  markerEnd?: { type: string } | undefined
  label?: unknown
  data: Record<string, unknown>
}

export interface CanvasGraphState {
  nodes: CanvasNodeLike[]
  edges: CanvasEdgeLike[]
}

// --- Narrowing helpers for untrusted tool-call input (B15: no `any`) ---

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function readString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function readText(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Round-trips a value to a bounded integer coordinate (B9): non-finite input
 * (e.g. JSON `1e999` parsed to Infinity) falls back, everything else is
 * clamped to NODE_COORD_LIMIT so it stays a valid Convex/Liveblocks value.
 */
export function clampCoordinate(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback
  const rounded = Math.round(raw)
  return Math.min(NODE_COORD_LIMIT, Math.max(-NODE_COORD_LIMIT, rounded))
}

function truncate(value: string, maxLength: number): string {
  return value.slice(0, maxLength)
}

// --- Compact DSL escaping (B6): labels may come from multi-line textareas ---

/** Escapes a label for the line-based compact DSL (newlines, pipes, backslashes). */
export function escapeDslText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '/')
    .replace(/\n/g, '\\n')
}

/** Inverse of escapeDslText: decodes `\n` / `\\` sequences back to real characters. */
export function unescapeDslText(value: string): string {
  let out = ''
  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    if (char === '\\' && i + 1 < value.length) {
      const next = value[i + 1]
      if (next === 'n') {
        out += '\n'
        i++
        continue
      }
      if (next === '\\') {
        out += '\\'
        i++
        continue
      }
    }
    out += char
  }
  return out
}

/**
 * Maps a handle to `<side>-<kind>` for the requested kind (B7). A model slip
 * like `top-source` as a target handle must not reference a nonexistent
 * handle, so the position word is kept and the kind is always enforced.
 */
export function normalizeHandle(handle: unknown, kind: 'source' | 'target'): string {
  const defaultSide = kind === 'source' ? 'bottom' : 'top'
  const trimmed = readString(handle)?.trim().toLowerCase()
  if (!trimmed) return `${defaultSide}-${kind}`
  const sideMatch = trimmed.match(/^(top|bottom|left|right)(?:-(?:source|target))?$/)
  if (sideMatch) return `${sideMatch[1]}-${kind}`
  return `${defaultSide}-${kind}`
}

function getNodeTypeForShape(shape: string): string {
  if (shape === 'frame') return 'frameNode'
  if (shape === 'text') return 'textNode'
  if (shape === 'freehand') return 'freehandNode'
  return 'canvasNode'
}

/**
 * Canonical node sizes, matching manual creation in
 * components/editor/canvas/canvas.tsx (getDefaultNodeSize and the text tool).
 * Text notes get a roomier box because AI annotations carry full labels (B4).
 */
export function getDefaultNodeStyle(shape: string): { width: number; height: number } {
  if (shape === 'frame') return { width: 420, height: 280 }
  if (shape === 'circle') return { width: 80, height: 80 }
  if (shape === 'diamond') return { width: 120, height: 90 }
  if (shape === 'text') return { width: 220, height: 64 }
  return { width: 150, height: 70 }
}

/**
 * Adds the default per-shape style to nodes that lack one (B4). CanvasNode
 * shapes render w-full h-full, so a node without style collapses to its
 * padding box. Existing styles are preserved.
 */
export function withDefaultNodeStyles<T extends { style?: unknown; data?: unknown }>(
  nodes: readonly T[]
): Array<T & { style: { width: number; height: number } }> {
  return nodes.map((node) => {
    const existingStyle = asRecord(node.style)
    if (
      readNumber(existingStyle?.width) !== null &&
      readNumber(existingStyle?.height) !== null
    ) {
      return { ...node, style: existingStyle as { width: number; height: number } }
    }
    const data = asRecord(node.data)
    const shape = readString(data?.shape) ?? 'rectangle'
    return { ...node, style: getDefaultNodeStyle(shape) }
  })
}

export function normalizeNode(raw: unknown, index: number): CanvasNodeLike {
  const record = asRecord(raw)
  const dataRecord = asRecord(record?.data)

  const rawShape = readString(record?.shape)
  const shape = rawShape && VALID_SHAPES.has(rawShape) ? rawShape : 'rectangle'
  const rawColor = readString(record?.color)
  const color = rawColor && VALID_COLORS.has(rawColor) ? rawColor : 'default'

  const rawPosition = asRecord(record?.position)
  const fallbackX = 100 + (index % 4) * 280
  const fallbackY = 100 + Math.floor(index / 4) * 170
  const x = clampCoordinate(rawPosition?.x, clampCoordinate(record?.x, fallbackX))
  const y = clampCoordinate(rawPosition?.y, clampCoordinate(record?.y, fallbackY))

  const data: Record<string, unknown> = {
    label: truncate(
      unescapeDslText(readText(record?.label) || readText(dataRecord?.label) || 'Untitled'),
      120
    ),
    shape,
    color,
  }

  const fontSize = readString(record?.fontSize)
  if (fontSize && VALID_FONT_SIZES.has(fontSize)) data.fontSize = fontSize
  const textAlign = readString(record?.textAlign)
  if (textAlign && VALID_TEXT_ALIGNS.has(textAlign)) data.textAlign = textAlign
  const borderStyle = readString(record?.borderStyle)
  if (borderStyle && VALID_BORDER_STYLES.has(borderStyle)) data.borderStyle = borderStyle
  const opacity = readNumber(record?.opacity)
  if (opacity !== null) data.opacity = Math.max(0.1, Math.min(1, opacity))
  if (typeof record?.locked === 'boolean') data.locked = record.locked

  return {
    id: readText(record?.id) || `node-${index}-${Date.now()}`,
    type: getNodeTypeForShape(shape),
    position: { x, y },
    style: getDefaultNodeStyle(shape),
    data,
  }
}

export function normalizeEdge(raw: unknown, index: number): CanvasEdgeLike {
  const record = asRecord(raw)
  const dataRecord = asRecord(record?.data)

  const rawArrowType = readString(record?.arrowType) ?? readString(dataRecord?.arrowType)
  const arrowType = rawArrowType && VALID_ARROW_TYPES.has(rawArrowType) ? rawArrowType : 'arrow'

  const rawLabel = readText(record?.label) || readText(dataRecord?.label)
  const data: Record<string, unknown> = {
    label: rawLabel ? truncate(unescapeDslText(rawLabel), 80) : '',
    // Always persist arrowType so `arrow` remains settable after `both`/`none` (B5).
    arrowType,
  }

  const lineStyle = readString(record?.lineStyle)
  if (lineStyle && VALID_LINE_STYLES.has(lineStyle)) data.lineStyle = lineStyle
  const lineType = readString(record?.lineType)
  if (lineType && VALID_LINE_TYPES.has(lineType)) data.lineType = lineType
  const strokeColor = readString(record?.strokeColor)
  if (strokeColor && strokeColor.trim()) data.strokeColor = strokeColor.trim()

  return {
    id: readText(record?.id) || `edge-${index}-${Date.now()}`,
    source: readText(record?.source) || '',
    target: readText(record?.target) || '',
    sourceHandle: normalizeHandle(record?.sourceHandle, 'source'),
    targetHandle: normalizeHandle(record?.targetHandle, 'target'),
    type: 'canvasEdge',
    markerEnd: arrowType === 'none' ? undefined : { type: 'arrowclosed' },
    data,
  }
}

/**
 * Compact DSL serialization (~70% fewer tokens than pretty-printed JSON)
 * to conserve Mistral context window and API rate limits. Labels are
 * newline-escaped so multiline textarea labels cannot corrupt the
 * line-based format (B6).
 */
export function serializeGraphCompact(nodes: CanvasNodeLike[], edges: CanvasEdgeLike[]): string {
  const nodeLines = (nodes || []).map((n) => {
    const label = escapeDslText(readText(n.data?.label) || readText(n.label) || 'Untitled')
    const shape = readString(n.data?.shape) ?? 'rectangle'
    const color = readString(n.data?.color) ?? 'default'
    const x = clampCoordinate(n.position?.x, 0)
    const y = clampCoordinate(n.position?.y, 0)
    const extras: string[] = []
    if (n.data?.fontSize && n.data.fontSize !== 'md') extras.push(`fs:${String(n.data.fontSize)}`)
    if (n.data?.borderStyle && n.data.borderStyle !== 'solid') {
      extras.push(`bd:${String(n.data.borderStyle)}`)
    }
    if (n.data?.locked) extras.push('locked')
    const extraStr = extras.length > 0 ? `|${extras.join(',')}` : ''
    return `${n.id}|${label}|${shape}|${color}|${x},${y}${extraStr}`
  })

  const edgeLines = (edges || []).map((e) => {
    const label = escapeDslText(readText(e.data?.label) || readText(e.label) || '')
    const lineStyle = readString(e.data?.lineStyle)
    const arrowType = readString(e.data?.arrowType)
    // Defaults stay implicit in the DSL to save tokens; arrowType remains
    // persisted on the edge itself (B5).
    const style = lineStyle && lineStyle !== 'solid' ? `|${lineStyle}` : ''
    const arrow = arrowType && arrowType !== 'arrow' ? `|${arrowType}` : ''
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
- Keep node labels concise (2-5 words, single line). Connect every non-text node.
- Edges must reference node ids that exist on the canvas. Never connect a node to itself or duplicate an existing connection.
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
      // Tool-call JSON for 4-7 nodes plus reasoning tokens needs >= ~3k.
      return { maxTokens: 3072, temperature: 0.35, detailHint: 'Keep it minimal and essential (4-7 nodes).' }
    case 'High':
      return { maxTokens: 5120, temperature: 0.5, detailHint: 'Include observability, caching, and resilience layers.' }
    case 'Extra':
      return {
        maxTokens: 6144,
        temperature: 0.55,
        detailHint: 'Design a thorough production topology with tier annotations, async flows, security boundaries, and observability.',
      }
    case 'Max':
      return {
        maxTokens: 8000,
        temperature: 0.55,
        detailHint:
          'Before emitting tools, silently plan the topology in stages: list tiers, then place components, then wire connections. Design an exhaustive production topology with tier annotations, async flows, security boundaries, and observability.',
      }
    case 'Medium':
    default:
      return { maxTokens: 4096, temperature: 0.45, detailHint: '' }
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
      description:
        'Add new edges between existing nodes. Both endpoints must reference existing node ids; self-connections and duplicate pairs are rejected.',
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
      description: 'Update existing edges by id. Set arrowType to "arrow" to restore the default arrow.',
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
      description: 'Add a text annotation or tier header node on the canvas. The id must not collide with an existing node id.',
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

/**
 * Kahn-style layered layout (B2): a node is only assigned its final level once
 * all of its predecessors have settled, so the queue can never re-process a
 * node. Nodes stuck in cycles (or downstream of one) are placed in a single
 * trailing layer ordered by their current y instead of looping forever.
 */
function computeLayeredLayout(
  nodes: CanvasNodeLike[],
  edges: CanvasEdgeLike[],
  direction: 'TB' | 'LR' = 'TB'
): CanvasNodeLike[] {
  if (nodes.length === 0) return nodes
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const n of nodes) {
    inDegree.set(n.id, 0)
    adj.set(n.id, [])
  }
  for (const e of edges) {
    if (e.source === e.target) continue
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

  const settled = new Set<string>()
  while (queue.length > 0) {
    const curr = queue.shift()!
    if (settled.has(curr)) continue
    settled.add(curr)
    const currLvl = level.get(curr) || 0
    for (const next of adj.get(curr) || []) {
      const nextLvl = level.get(next)
      if (nextLvl === undefined || nextLvl < currLvl + 1) {
        level.set(next, currLvl + 1)
      }
      const remaining = (inDegree.get(next) || 1) - 1
      inDegree.set(next, remaining)
      if (remaining === 0) queue.push(next)
    }
  }

  const xGap = 280
  const yGap = 170
  const positioned = new Map<string, { x: number; y: number }>()
  let maxLevel = -1

  const layers = new Map<number, CanvasNodeLike[]>()
  for (const n of nodes) {
    if (!settled.has(n.id)) continue
    const lvl = level.get(n.id) ?? 0
    if (lvl > maxLevel) maxLevel = lvl
    if (!layers.has(lvl)) layers.set(lvl, [])
    layers.get(lvl)!.push(n)
  }

  const sortedLevels = Array.from(layers.keys()).sort((a, b) => a - b)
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

  // Trailing layer for cyclic remainder, ordered by current y (B2).
  const cyclic = nodes
    .filter((n) => !settled.has(n.id))
    .sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0))
  const cyclicLevel = maxLevel + 1
  cyclic.forEach((n, idx) => {
    const pos =
      direction === 'LR'
        ? { x: 100 + cyclicLevel * xGap, y: 100 + idx * yGap }
        : { x: 100 + idx * xGap, y: 100 + cyclicLevel * yGap }
    positioned.set(n.id, pos)
  })

  return nodes.map((n) => ({
    ...n,
    position: positioned.get(n.id) || n.position,
  }))
}

/**
 * Parses tool-call arguments defensively (B3): a truncated or malformed JSON
 * string becomes `null` (reported as a failed step) instead of throwing.
 */
function parseToolArgs(rawArgs: unknown): Record<string, unknown> | null {
  if (typeof rawArgs === 'string') {
    try {
      return asRecord(JSON.parse(rawArgs)) ?? {}
    } catch {
      return null
    }
  }
  return asRecord(rawArgs) ?? {}
}

export function executeCanvasToolCall(
  state: CanvasGraphState,
  toolName: string,
  rawArgs: unknown,
  stepIndex: number
): { state: CanvasGraphState; step: CanvasToolStep; output: string; summary?: string } {
  const parsedArgs = parseToolArgs(rawArgs)
  if (parsedArgs === null) {
    const stepId = `step-${stepIndex}-${toolName}`
    return {
      state,
      step: {
        id: stepId,
        tool: toolName,
        label: `Malformed arguments for ${toolName}`,
        status: 'failed',
        detail: 'Tool-call arguments are not valid JSON (possibly truncated output).',
      },
      output: JSON.stringify({ ok: false, error: 'Arguments are not valid JSON' }),
    }
  }
  const args = parsedArgs
  let nodes = [...state.nodes]
  let edges = [...state.edges]
  const stepId = `step-${stepIndex}-${toolName}`

  switch (toolName) {
    case 'set_architecture': {
      const rawNodes: unknown[] = Array.isArray(args.nodes) ? args.nodes : []
      const rawEdges: unknown[] = Array.isArray(args.edges) ? args.edges : []

      // Dedupe model-supplied duplicate ids (first wins) for accurate counts (B8).
      const seenNodeIds = new Set<string>()
      const uniqueRawNodes: unknown[] = []
      for (const raw of rawNodes) {
        const id = readText(asRecord(raw)?.id)
        if (id && seenNodeIds.has(id)) continue
        if (id) seenNodeIds.add(id)
        uniqueRawNodes.push(raw)
      }
      const seenEdgeIds = new Set<string>()
      const uniqueRawEdges: unknown[] = []
      for (const raw of rawEdges) {
        const id = readText(asRecord(raw)?.id)
        if (id && seenEdgeIds.has(id)) continue
        if (id) seenEdgeIds.add(id)
        uniqueRawEdges.push(raw)
      }

      nodes = uniqueRawNodes.map((n, i) => normalizeNode(n, i))
      const nodeIds = new Set(nodes.map((n) => n.id))
      edges = []
      for (let i = 0; i < uniqueRawEdges.length; i++) {
        const normalized = normalizeEdge(uniqueRawEdges[i], i)
        if (
          !normalized.source ||
          !normalized.target ||
          normalized.source === normalized.target ||
          !nodeIds.has(normalized.source) ||
          !nodeIds.has(normalized.target)
        ) {
          continue // Drop dangling/self edges so they never silently fail to render
        }
        edges.push(normalized)
      }

      const label = `Built ${nodes.length} nodes & ${edges.length} connections`
      return {
        state: { nodes, edges },
        step: { id: stepId, tool: toolName, label, status: 'done' },
        output: JSON.stringify({ ok: true, nodes: nodes.length, edges: edges.length }),
        summary: typeof args.summary === 'string' ? args.summary : undefined,
      }
    }

    case 'add_nodes': {
      const incoming: unknown[] = Array.isArray(args.nodes) ? args.nodes : []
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
      const updates: unknown[] = Array.isArray(args.updates) ? args.updates : []
      const byId = new Map<string, Record<string, unknown>>()
      for (const u of updates) {
        const record = asRecord(u)
        const id = readText(record?.id)
        if (record && id) byId.set(id, record)
      }
      let updatedCount = 0
      nodes = nodes.map((n) => {
        const u = byId.get(n.id)
        if (!u) return n
        updatedCount++
        const nextShapeRaw = readString(u.shape)
        const nextShape = nextShapeRaw && VALID_SHAPES.has(nextShapeRaw)
          ? nextShapeRaw
          : readString(n.data?.shape) || 'rectangle'
        const nextColorRaw = readString(u.color)
        const nextColor = nextColorRaw && VALID_COLORS.has(nextColorRaw)
          ? nextColorRaw
          : readString(n.data?.color) || 'default'
        const nextLabel = readText(u.label)
        const nextFontSize = readString(u.fontSize)
        const nextBorderStyle = readString(u.borderStyle)
        return {
          ...n,
          type: getNodeTypeForShape(nextShape),
          position: {
            x: clampCoordinate(u.x, clampCoordinate(n.position?.x, 100)),
            y: clampCoordinate(u.y, clampCoordinate(n.position?.y, 100)),
          },
          data: {
            ...n.data,
            ...(nextLabel !== null
              ? { label: truncate(unescapeDslText(nextLabel), 120) }
              : {}),
            shape: nextShape,
            color: nextColor,
            ...(nextFontSize && VALID_FONT_SIZES.has(nextFontSize)
              ? { fontSize: nextFontSize }
              : {}),
            ...(nextBorderStyle && VALID_BORDER_STYLES.has(nextBorderStyle)
              ? { borderStyle: nextBorderStyle }
              : {}),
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
      const toRemove = new Set(
        (Array.isArray(args.nodeIds) ? args.nodeIds : []).map((id) => readText(id) ?? '')
      )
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
      const incoming: unknown[] = Array.isArray(args.edges) ? args.edges : []
      const nodeIds = new Set(nodes.map((n) => n.id))
      const pairKey = (source: string, target: string) => `${source}->${target}`
      const existingPairs = new Set(edges.map((e) => pairKey(e.source, e.target)))
      const usedEdgeIds = new Set(edges.map((e) => e.id))
      let addedCount = 0
      let skippedCount = 0
      for (let i = 0; i < incoming.length; i++) {
        const normalized = normalizeEdge(incoming[i], edges.length + i)
        // Validate endpoints, reject self/duplicate connections (B8).
        if (
          !normalized.source ||
          !normalized.target ||
          normalized.source === normalized.target ||
          !nodeIds.has(normalized.source) ||
          !nodeIds.has(normalized.target) ||
          existingPairs.has(pairKey(normalized.source, normalized.target))
        ) {
          skippedCount++
          continue
        }
        while (usedEdgeIds.has(normalized.id)) {
          normalized.id = `${normalized.id}-${i}`
        }
        usedEdgeIds.add(normalized.id)
        existingPairs.add(pairKey(normalized.source, normalized.target))
        edges.push(normalized)
        addedCount++
      }
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Wired ${addedCount} ${addedCount === 1 ? 'connection' : 'connections'}${
            skippedCount > 0 ? `, skipped ${skippedCount}` : ''
          }`,
          status: 'done',
        },
        output: JSON.stringify({ ok: true, added: addedCount, skipped: skippedCount }),
      }
    }

    case 'update_edges': {
      const updates: unknown[] = Array.isArray(args.updates) ? args.updates : []
      const byId = new Map<string, Record<string, unknown>>()
      for (const u of updates) {
        const record = asRecord(u)
        const id = readText(record?.id)
        if (record && id) byId.set(id, record)
      }
      let updatedCount = 0
      edges = edges.map((e) => {
        const u = byId.get(e.id)
        if (!u) return e
        updatedCount++
        const nextArrowRaw = readString(u.arrowType)
        // Fall back to the current value, but always persist the resolved
        // arrowType so it can be reset to "arrow" (B5).
        const arrowType =
          nextArrowRaw && VALID_ARROW_TYPES.has(nextArrowRaw)
            ? nextArrowRaw
            : readString(e.data?.arrowType) || 'arrow'
        const nextLabel = readText(u.label)
        const nextLineStyle = readString(u.lineStyle)
        const nextLineType = readString(u.lineType)
        return {
          ...e,
          markerEnd: arrowType === 'none' ? undefined : { type: 'arrowclosed' },
          data: {
            ...e.data,
            ...(nextLabel !== null ? { label: truncate(unescapeDslText(nextLabel), 80) } : {}),
            ...(nextLineStyle && VALID_LINE_STYLES.has(nextLineStyle)
              ? { lineStyle: nextLineStyle }
              : {}),
            ...(nextLineType && VALID_LINE_TYPES.has(nextLineType)
              ? { lineType: nextLineType }
              : {}),
            arrowType,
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
      const toRemove = new Set(
        (Array.isArray(args.edgeIds) ? args.edgeIds : []).map((id) => readText(id) ?? '')
      )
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
      // Force a unique id so a colliding model-supplied id cannot overwrite an
      // existing node in the client apply (B8).
      const baseId = readText(args.id) || `note-${Date.now()}-${stepIndex}`
      const existingIds = new Set(nodes.map((n) => n.id))
      let uniqueId = baseId
      let suffix = 1
      while (existingIds.has(uniqueId)) {
        uniqueId = `${baseId}-${suffix}`
        suffix++
      }
      const annotation = normalizeNode(
        {
          id: uniqueId,
          label: readText(args.label) || 'Architecture Note',
          shape: 'text',
          color: readString(args.color) || 'default',
          x: args.x ?? 100,
          y: args.y ?? 40,
          fontSize: readString(args.fontSize) || 'lg',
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
      const dir = readString(args.direction) === 'LR' ? 'LR' : 'TB'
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
