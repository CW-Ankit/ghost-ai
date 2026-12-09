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

const COLOR_STROKE_HEX: Record<string, string> = {
  default: 'var(--border-subtle)',
  blue: '#52A8FF',
  purple: '#BF7AF0',
  orange: '#FF990A',
  red: '#FF6166',
  pink: '#F75F8F',
  green: '#62C073',
  teal: '#00c8d4',
}

const NODE_STROKE_HEX: Record<string, string> = {
  default: '#4b5565',
  blue: '#52A8FF',
  purple: '#BF7AF0',
  orange: '#FF990A',
  red: '#FF6166',
  pink: '#F75F8F',
  green: '#62C073',
  teal: '#00c8d4',
}

const NODE_TEXT_HEX: Record<string, string> = {
  default: 'var(--text-primary)',
  blue: '#8ec8ff',
  purple: '#d8aff8',
  orange: '#ffba52',
  red: '#ff9498',
  pink: '#fa94b4',
  green: '#8fdba0',
  teal: '#5ce6ef',
}

export const VALID_LINE_STYLES = new Set(['solid', 'dashed', 'dotted'])
export const VALID_LINE_TYPES = new Set(['smooth', 'straight', 'bezier', 'step'])
export const VALID_ARROW_TYPES = new Set(['arrow', 'open', 'dot', 'none', 'both'])
export const VALID_FONT_SIZES = new Set(['sm', 'md', 'lg'])
export const VALID_TEXT_ALIGNS = new Set(['left', 'center', 'right'])
export const VALID_BORDER_STYLES = new Set(['solid', 'dashed', 'dotted', 'none'])
export const VALID_FILL_STYLES = new Set(['solid', 'hachure', 'cross-hatch', 'none'])
export const VALID_ROUNDNESS = new Set(['sharp', 'round'])
export const VALID_ALIGNMENTS = new Set(['left', 'center', 'right', 'top', 'middle', 'bottom'])
export const VALID_DISTRIBUTE_AXES = new Set(['horizontal', 'vertical'])
export const VALID_LAYER_ACTIONS = new Set(['front', 'forward', 'backward', 'back'])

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
  width?: number
  height?: number
  zIndex?: number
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

export interface SerializeGraphOptions {
  selectedNodeIds?: string[]
  selectedEdgeIds?: string[]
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

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => readText(item)).filter((item): item is string => Boolean(item))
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

function clampDimension(raw: unknown, fallback: number, min: number, max = 4000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, Math.round(raw)))
}

/**
 * Normalizes opacity to canvas percentage `[10, 100]`.
 * Accepts both percentage (`10..100`) and unit decimal (`0.1..1`) so LLMs
 * passing `0.5` never produce near-invisible `0.5%` nodes.
 */
export function normalizeOpacity(raw: unknown): number | null {
  const num = readNumber(raw)
  if (num === null) return null
  const pct = num > 0 && num <= 1 ? Math.round(num * 100) : Math.round(num)
  return Math.max(10, Math.min(100, pct))
}

function normalizeStrokeWidth(raw: unknown): number | null {
  const num = readNumber(raw)
  if (num === null) return null
  return Math.round(Math.max(1, Math.min(8, num)) * 10) / 10
}

function normalizeRoughness(raw: unknown): 0 | 1 | 2 | null {
  const num = readNumber(raw)
  if (num === 0 || num === 1 || num === 2) return num
  return null
}

function resolveStrokeColor(raw: unknown, kind: 'node' | 'edge' | 'text' = 'edge'): string | null {
  const str = readString(raw)?.trim()
  if (!str) return null
  const lower = str.toLowerCase()
  const table =
    kind === 'text' ? NODE_TEXT_HEX : kind === 'node' ? NODE_STROKE_HEX : COLOR_STROKE_HEX
  if (lower in table) return table[lower]
  if (/^(#[0-9a-f]{3,8}|rgb\(|rgba\(|var\(--)/i.test(str)) {
    return truncate(str, 48)
  }
  return null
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

function getNodeBox(node: CanvasNodeLike): { x: number; y: number; width: number; height: number } {
  const shape = readString(node.data?.shape) ?? 'rectangle'
  const defaults = getDefaultNodeStyle(shape)
  const width = readNumber(node.style?.width) ?? readNumber(node.width) ?? defaults.width
  const height = readNumber(node.style?.height) ?? readNumber(node.height) ?? defaults.height
  return {
    x: clampCoordinate(node.position?.x, 0),
    y: clampCoordinate(node.position?.y, 0),
    width: Math.max(24, width),
    height: Math.max(24, height),
  }
}

/**
 * Picks optimal source/target handle IDs between two nodes based on the vector
 * separating their centers so connectors route cleanly in both TB and LR flows.
 */
export function resolveOptimalHandlesForNodes(
  sourceNode: CanvasNodeLike,
  targetNode: CanvasNodeLike
): { sourceHandle: string; targetHandle: string } {
  const s = getNodeBox(sourceNode)
  const t = getNodeBox(targetNode)
  const sx = s.x + s.width / 2
  const sy = s.y + s.height / 2
  const tx = t.x + t.width / 2
  const ty = t.y + t.height / 2
  const dx = tx - sx
  const dy = ty - sy

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right-source', targetHandle: 'left-target' }
      : { sourceHandle: 'left-source', targetHandle: 'right-target' }
  }
  return dy >= 0
    ? { sourceHandle: 'bottom-source', targetHandle: 'top-target' }
    : { sourceHandle: 'top-source', targetHandle: 'bottom-target' }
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
    if (readNumber(existingStyle?.width) !== null && readNumber(existingStyle?.height) !== null) {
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
  const styleRecord = asRecord(record?.style)

  const rawShape = readString(record?.shape) ?? readString(dataRecord?.shape)
  const shape = rawShape && VALID_SHAPES.has(rawShape) ? rawShape : 'rectangle'
  const rawColor = readString(record?.color) ?? readString(dataRecord?.color)
  const color =
    rawColor && VALID_COLORS.has(rawColor) ? rawColor : shape === 'frame' ? 'teal' : 'default'

  const rawPosition = asRecord(record?.position)
  const fallbackX = 100 + (index % 4) * 280
  const fallbackY = 100 + Math.floor(index / 4) * 170
  const x = clampCoordinate(rawPosition?.x, clampCoordinate(record?.x, fallbackX))
  const y = clampCoordinate(rawPosition?.y, clampCoordinate(record?.y, fallbackY))

  const defaults = getDefaultNodeStyle(shape)
  const minW = shape === 'frame' ? 200 : 48
  const minH = shape === 'frame' ? 140 : 28
  const width = clampDimension(record?.width ?? styleRecord?.width, defaults.width, minW)
  const height = clampDimension(record?.height ?? styleRecord?.height, defaults.height, minH)

  const data: Record<string, unknown> = {
    label: truncate(
      unescapeDslText(
        readText(record?.label) ||
          readText(dataRecord?.label) ||
          (shape === 'frame' ? 'Container' : 'Untitled')
      ),
      120
    ),
    shape,
    color,
  }

  const fontSize = readString(record?.fontSize) ?? readString(dataRecord?.fontSize)
  if (fontSize && VALID_FONT_SIZES.has(fontSize)) data.fontSize = fontSize
  const textAlign = readString(record?.textAlign) ?? readString(dataRecord?.textAlign)
  if (textAlign && VALID_TEXT_ALIGNS.has(textAlign)) data.textAlign = textAlign
  const borderStyle = readString(record?.borderStyle) ?? readString(dataRecord?.borderStyle)
  if (borderStyle && VALID_BORDER_STYLES.has(borderStyle)) {
    data.borderStyle = borderStyle
  } else if (shape === 'frame') {
    data.borderStyle = 'dashed'
  }
  const fillStyle = readString(record?.fillStyle) ?? readString(dataRecord?.fillStyle)
  if (fillStyle && VALID_FILL_STYLES.has(fillStyle)) data.fillStyle = fillStyle
  const roughness = normalizeRoughness(record?.roughness ?? dataRecord?.roughness)
  if (roughness !== null) data.roughness = roughness
  const roundness = readString(record?.roundness) ?? readString(dataRecord?.roundness)
  if (roundness && VALID_ROUNDNESS.has(roundness)) data.roundness = roundness
  const strokeWidth = normalizeStrokeWidth(record?.strokeWidth ?? dataRecord?.strokeWidth)
  if (strokeWidth !== null) data.strokeWidth = strokeWidth
  const strokeColor = resolveStrokeColor(
    record?.strokeColor ?? dataRecord?.strokeColor,
    shape === 'text' ? 'text' : 'node'
  )
  if (strokeColor) data.strokeColor = strokeColor
  const opacity = normalizeOpacity(record?.opacity ?? dataRecord?.opacity)
  if (opacity !== null) data.opacity = opacity
  const locked = record?.locked ?? dataRecord?.locked
  if (typeof locked === 'boolean') data.locked = locked

  const rawZ = readNumber(record?.zIndex)
  const zIndex = shape === 'frame' ? (rawZ !== null && rawZ < 0 ? rawZ : -10) : (rawZ ?? undefined)

  return {
    id: readText(record?.id) || `node-${index}-${Date.now()}`,
    type: getNodeTypeForShape(shape),
    position: { x, y },
    style: { width, height },
    ...(shape === 'frame' ? { width, height } : {}),
    ...(zIndex !== undefined ? { zIndex } : {}),
    data,
  }
}

export function normalizeEdge(
  raw: unknown,
  index: number,
  nodeById?: Map<string, CanvasNodeLike>
): CanvasEdgeLike {
  const record = asRecord(raw)
  const dataRecord = asRecord(record?.data)

  const rawArrowType = readString(record?.arrowType) ?? readString(dataRecord?.arrowType)
  const arrowType = rawArrowType && VALID_ARROW_TYPES.has(rawArrowType) ? rawArrowType : 'arrow'

  const rawLabel = readText(record?.label) ?? readText(dataRecord?.label)
  const data: Record<string, unknown> = {
    label: rawLabel ? truncate(unescapeDslText(rawLabel), 80) : '',
    // Always persist arrowType so `arrow` remains settable after `both`/`none` (B5).
    arrowType,
  }

  const lineStyle = readString(record?.lineStyle) ?? readString(dataRecord?.lineStyle)
  if (lineStyle && VALID_LINE_STYLES.has(lineStyle)) data.lineStyle = lineStyle
  const lineType = readString(record?.lineType) ?? readString(dataRecord?.lineType)
  if (lineType && VALID_LINE_TYPES.has(lineType)) data.lineType = lineType
  const strokeColor = resolveStrokeColor(record?.strokeColor ?? dataRecord?.strokeColor, 'edge')
  if (strokeColor) data.strokeColor = strokeColor
  const strokeWidth = normalizeStrokeWidth(record?.strokeWidth ?? dataRecord?.strokeWidth)
  if (strokeWidth !== null) data.strokeWidth = Math.min(6, strokeWidth)
  const animated = record?.animated ?? dataRecord?.animated
  if (typeof animated === 'boolean') data.animated = animated

  const source = readText(record?.source) || ''
  const target = readText(record?.target) || ''
  const srcNode = nodeById?.get(source)
  const tgtNode = nodeById?.get(target)
  const optimalHandles = srcNode && tgtNode ? resolveOptimalHandlesForNodes(srcNode, tgtNode) : null

  const hasExplicitSourceHandle = Boolean(readString(record?.sourceHandle)?.trim())
  const hasExplicitTargetHandle = Boolean(readString(record?.targetHandle)?.trim())

  return {
    id: readText(record?.id) || `edge-${index}-${Date.now()}`,
    source,
    target,
    sourceHandle: hasExplicitSourceHandle
      ? normalizeHandle(record?.sourceHandle, 'source')
      : (optimalHandles?.sourceHandle ?? normalizeHandle(undefined, 'source')),
    targetHandle: hasExplicitTargetHandle
      ? normalizeHandle(record?.targetHandle, 'target')
      : (optimalHandles?.targetHandle ?? normalizeHandle(undefined, 'target')),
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
export function serializeGraphCompact(
  nodes: CanvasNodeLike[],
  edges: CanvasEdgeLike[],
  options: SerializeGraphOptions = {}
): string {
  const selectedNodes = new Set(options.selectedNodeIds ?? [])
  const selectedEdges = new Set(options.selectedEdgeIds ?? [])

  const nodeLines = (nodes || []).map((n) => {
    const shape = readString(n.data?.shape) ?? 'rectangle'
    const label =
      shape === 'freehand'
        ? 'sketch'
        : escapeDslText(readText(n.data?.label) || readText(n.label) || 'Untitled')
    const color = readString(n.data?.color) ?? 'default'
    const box = getNodeBox(n)
    const defaults = getDefaultNodeStyle(shape)
    const extras: string[] = []
    if (n.data?.locked) extras.push('locked')
    if (selectedNodes.has(n.id)) extras.push('selected')
    if (shape === 'frame' || box.width !== defaults.width || box.height !== defaults.height) {
      if (
        readNumber(n.style?.width) !== null ||
        readNumber(n.width) !== null ||
        shape === 'frame'
      ) {
        extras.push(`${Math.round(box.width)}x${Math.round(box.height)}`)
      }
    }
    if (n.data?.fontSize && n.data.fontSize !== 'md') extras.push(`fs:${String(n.data.fontSize)}`)
    if (n.data?.textAlign && n.data.textAlign !== 'center') {
      extras.push(`ta:${String(n.data.textAlign)}`)
    }
    if (n.data?.borderStyle && n.data.borderStyle !== 'solid') {
      extras.push(`bd:${String(n.data.borderStyle)}`)
    }
    if (n.data?.fillStyle && n.data.fillStyle !== 'solid') {
      extras.push(`fill:${String(n.data.fillStyle)}`)
    }
    if (typeof n.data?.roughness === 'number' && n.data.roughness !== 1) {
      extras.push(`rough:${n.data.roughness}`)
    }
    if (n.data?.roundness && n.data.roundness !== 'round') {
      extras.push(`round:${String(n.data.roundness)}`)
    }
    if (typeof n.data?.opacity === 'number' && n.data.opacity < 100) {
      extras.push(`op:${n.data.opacity}`)
    }
    const extraStr = extras.length > 0 ? `|${extras.join(',')}` : ''
    return `${n.id}|${label}|${shape}|${color}|${box.x},${box.y}${extraStr}`
  })

  const edgeLines = (edges || []).map((e) => {
    const label = escapeDslText(readText(e.data?.label) || readText(e.label) || '')
    const lineStyle = readString(e.data?.lineStyle)
    const lineType = readString(e.data?.lineType)
    const arrowType = readString(e.data?.arrowType)
    // Defaults stay implicit in the DSL to save tokens; arrowType remains
    // persisted on the edge itself (B5).
    const style = lineStyle && lineStyle !== 'solid' ? `|${lineStyle}` : ''
    const arrow = arrowType && arrowType !== 'arrow' ? `|${arrowType}` : ''
    const routing = lineType && lineType !== 'smooth' ? `|${lineType}` : ''
    const flow = e.data?.animated ? '|flow' : ''
    const sel = selectedEdges.has(e.id) ? '|selected' : ''
    return `${e.id}|${e.source}->${e.target}|${label}${style}${arrow}${routing}${flow}${sel}`
  })

  return `NODES(${nodeLines.length}):\n${nodeLines.join('\n')}\nEDGES(${edgeLines.length}):\n${edgeLines.join('\n')}`
}

/**
 * Ultra-compact system prompt (~1260 chars) for Mistral Architect with Canvas Tools.
 */
export const ARCHITECT_SYSTEM_PROMPT = `You are Ghost AI, a senior system architect operating a live canvas via tools.
SHAPES: rectangle(service), diamond(gateway/router), circle(event/client), pill(worker/microservice), cylinder(db/cache), hexagon(external/3p), frame(VPC/tier container via encloseIds), text(header/note).
COLORS: default, blue(API), purple(AI/compute), orange(queue/events), red(alerts/cache), pink(UI), green(DB/storage), teal(infra).
NODE STYLE: fillStyle=solid|hachure|cross-hatch|none, roughness=0|1|2, roundness=sharp|round, borderStyle=solid|dashed|dotted|none, opacity=10-100, layer=front|back.
EDGES: lineStyle=solid|dashed(async)|dotted(opt), lineType=smooth|straight|bezier|step, arrowType=arrow|open|dot|both|none, animated=true(stream). Handles auto-resolve if omitted.
LAYOUT: Space >=260px X, >=160px Y from (100,100) or VIEWPORT_CENTER. Flow TB or LR. Never overlap.
RULES:
- Empty canvas/reset: call set_architecture (6-14 connected nodes; wrap tiers with frame+encloseIds when helpful).
- Existing canvas: use targeted tools (add_nodes, update_nodes, remove_nodes, connect_nodes, update_edges, remove_edges, annotate_canvas, auto_layout). Never edit [locked] nodes; focus on [selected] items when asked.
- Concise labels (2-5 words). Wire all service nodes; no self/duplicate edges.
- Explanations/chat: reply in plain text without tools.
- After tools, give a crisp 1-2 sentence summary.`

/**
 * Ultra-compact system prompt (~715 chars) for Mistral Technical Spec generation.
 */
export const COMPACT_SPEC_SYSTEM_PROMPT = `You are Ghost AI, a principal systems architect. Generate a production-grade Markdown technical specification from the architecture graph (including frame boundaries, nodes, and edge protocols).
Include:
1. Executive Overview (purpose, architecture pattern, tier boundaries)
2. System Components (Markdown table: Component, Role, Recommended Stack, Scaling)
3. Data Flow & Protocols (sync/async/streaming paths, payloads, contracts)
4. Infrastructure & HA (deployment, replication, failover)
5. Security & Zero-Trust (authN/authZ, TLS/mTLS, secrets, encryption)
6. Observability & SLAs (P95 latency, availability target, metrics, tracing)
Be concrete and specific to the graph. Output ONLY raw Markdown.`

export function getEffortConfig(effort?: string): {
  maxTokens: number
  temperature: number
  detailHint: string
} {
  switch (effort) {
    case 'Low':
      // Tool-call JSON for 4-7 nodes plus reasoning tokens needs >= ~3k.
      return {
        maxTokens: 3072,
        temperature: 0.35,
        detailHint: 'Keep it minimal and essential (4-7 nodes).',
      }
    case 'High':
      return {
        maxTokens: 5120,
        temperature: 0.5,
        detailHint: 'Include observability, caching, and resilience layers.',
      }
    case 'Extra':
      return {
        maxTokens: 6144,
        temperature: 0.55,
        detailHint:
          'Design a thorough production topology with frame boundaries, tier annotations, async flows, security, and observability.',
      }
    case 'Max':
      return {
        maxTokens: 8000,
        temperature: 0.55,
        detailHint:
          'Before emitting tools, silently plan the topology in stages: list tiers, place components, group with frames, then wire connections. Design an exhaustive production topology with security boundaries, async/streaming edges, and observability.',
      }
    case 'Medium':
    default:
      return { maxTokens: 4096, temperature: 0.45, detailHint: '' }
  }
}

const TOOL_NODE_SHAPES = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
]
const TOOL_COLORS = ['default', 'blue', 'purple', 'orange', 'red', 'pink', 'green', 'teal']
const TOOL_FONT_SIZES = ['sm', 'md', 'lg']
const TOOL_TEXT_ALIGNS = ['left', 'center', 'right']
const TOOL_BORDER_STYLES = ['solid', 'dashed', 'dotted', 'none']
const TOOL_FILL_STYLES = ['solid', 'hachure', 'cross-hatch', 'none']
const TOOL_ROUNDNESS = ['sharp', 'round']
const TOOL_LINE_STYLES = ['solid', 'dashed', 'dotted']
const TOOL_LINE_TYPES = ['smooth', 'straight', 'bezier', 'step']
const TOOL_ARROW_TYPES = ['arrow', 'open', 'dot', 'both', 'none']
const TOOL_SOURCE_HANDLES = ['top-source', 'bottom-source', 'left-source', 'right-source']
const TOOL_TARGET_HANDLES = ['top-target', 'bottom-target', 'left-target', 'right-target']

export const MISTRAL_CANVAS_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'set_architecture',
      description:
        'Create or replace the full canvas architecture with nodes, optional frame containers, and edges.',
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
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                width: { type: 'number' },
                height: { type: 'number' },
                encloseIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'For frame shape: auto-size frame to wrap these node IDs',
                },
                fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
                textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
                borderStyle: { type: 'string', enum: TOOL_BORDER_STYLES },
                fillStyle: { type: 'string', enum: TOOL_FILL_STYLES },
                roughness: { type: 'number', enum: [0, 1, 2] },
                roundness: { type: 'string', enum: TOOL_ROUNDNESS },
                opacity: { type: 'number' },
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
                sourceHandle: { type: 'string', enum: TOOL_SOURCE_HANDLES },
                targetHandle: { type: 'string', enum: TOOL_TARGET_HANDLES },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: TOOL_LINE_STYLES },
                lineType: { type: 'string', enum: TOOL_LINE_TYPES },
                arrowType: { type: 'string', enum: TOOL_ARROW_TYPES },
                animated: { type: 'boolean' },
                strokeColor: { type: 'string' },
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
      description:
        'Add new nodes or frame containers to the existing canvas without removing existing ones.',
      parameters: {
        type: 'object',
        required: ['nodes'],
        properties: {
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'label', 'shape', 'color'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                width: { type: 'number' },
                height: { type: 'number' },
                encloseIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'For frame shape: auto-size frame to wrap these node IDs',
                },
                fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
                textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
                borderStyle: { type: 'string', enum: TOOL_BORDER_STYLES },
                fillStyle: { type: 'string', enum: TOOL_FILL_STYLES },
                roughness: { type: 'number', enum: [0, 1, 2] },
                roundness: { type: 'string', enum: TOOL_ROUNDNESS },
                opacity: { type: 'number' },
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
      description:
        'Update properties, styles, layer order, frame enclosure, or positions of existing unlocked nodes by id.',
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
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                width: { type: 'number' },
                height: { type: 'number' },
                encloseIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'For frame shape: refit frame tightly around these node IDs',
                },
                fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
                textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
                borderStyle: { type: 'string', enum: TOOL_BORDER_STYLES },
                fillStyle: { type: 'string', enum: TOOL_FILL_STYLES },
                roughness: { type: 'number', enum: [0, 1, 2] },
                roundness: { type: 'string', enum: TOOL_ROUNDNESS },
                strokeWidth: { type: 'number' },
                strokeColor: { type: 'string' },
                opacity: { type: 'number' },
                locked: { type: 'boolean' },
                layer: { type: 'string', enum: ['front', 'forward', 'backward', 'back'] },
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
      description:
        'Remove nodes by id and prune their connected edges. Set respectLocked: true to skip locked nodes.',
      parameters: {
        type: 'object',
        required: ['nodeIds'],
        properties: {
          nodeIds: { type: 'array', items: { type: 'string' } },
          respectLocked: {
            type: 'boolean',
            description: 'When true, skip nodes marked as locked',
          },
          force: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'connect_nodes',
      description:
        'Add new edges between existing nodes. Both endpoints must exist; self-connections and duplicate pairs are rejected. Handles auto-resolve if omitted.',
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
                sourceHandle: { type: 'string', enum: TOOL_SOURCE_HANDLES },
                targetHandle: { type: 'string', enum: TOOL_TARGET_HANDLES },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: TOOL_LINE_STYLES },
                lineType: { type: 'string', enum: TOOL_LINE_TYPES },
                arrowType: { type: 'string', enum: TOOL_ARROW_TYPES },
                animated: { type: 'boolean' },
                strokeColor: { type: 'string' },
                strokeWidth: { type: 'number' },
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
      description:
        'Update existing edges (style, routing, flow animation, label, reversal, or rewiring) by id.',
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
                source: { type: 'string' },
                target: { type: 'string' },
                sourceHandle: { type: 'string', enum: TOOL_SOURCE_HANDLES },
                targetHandle: { type: 'string', enum: TOOL_TARGET_HANDLES },
                reverse: { type: 'boolean', description: 'Swap source and target endpoints' },
                label: { type: 'string' },
                lineStyle: { type: 'string', enum: TOOL_LINE_STYLES },
                lineType: { type: 'string', enum: TOOL_LINE_TYPES },
                arrowType: { type: 'string', enum: TOOL_ARROW_TYPES },
                animated: { type: 'boolean' },
                strokeColor: { type: 'string' },
                strokeWidth: { type: 'number' },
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
      description:
        'Add a text annotation or tier header node on the canvas. The id must not collide with an existing node id.',
      parameters: {
        type: 'object',
        required: ['label', 'x', 'y'],
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          color: { type: 'string', enum: TOOL_COLORS },
          fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
          textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'auto_layout',
      description:
        'Organize nodes into a clean non-overlapping layered grid, or align/distribute specific nodeIds.',
      parameters: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['TB', 'LR'] },
          nodeIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional subset of nodes to layout, align, or distribute',
          },
          align: { type: 'string', enum: ['left', 'center', 'right', 'top', 'middle', 'bottom'] },
          distribute: { type: 'string', enum: ['horizontal', 'vertical'] },
        },
      },
    },
  },
]

// --- Spatial, Frame & Layout Helpers ---

function isLayoutStaticNode(node: CanvasNodeLike): boolean {
  const shape = readString(node.data?.shape) ?? 'rectangle'
  return Boolean(node.data?.locked) || shape === 'frame' || shape === 'freehand' || shape === 'text'
}

function findEnclosedChildIds(frame: CanvasNodeLike, allNodes: CanvasNodeLike[]): string[] {
  const fBox = getNodeBox(frame)
  const right = fBox.x + fBox.width
  const bottom = fBox.y + fBox.height
  return allNodes
    .filter((candidate) => {
      if (candidate.id === frame.id) return false
      const shape = readString(candidate.data?.shape) ?? 'rectangle'
      if (shape === 'frame' || candidate.data?.locked) return false
      const cBox = getNodeBox(candidate)
      const cx = cBox.x + cBox.width / 2
      const cy = cBox.y + cBox.height / 2
      return cx >= fBox.x && cx <= right && cy >= fBox.y && cy <= bottom
    })
    .map((n) => n.id)
}

function fitFrameAroundNodeIds(
  frame: CanvasNodeLike,
  targetIds: Set<string>,
  allNodes: CanvasNodeLike[],
  padding = 36
): CanvasNodeLike {
  const children = allNodes.filter((n) => targetIds.has(n.id) && n.id !== frame.id)
  if (children.length === 0) return frame
  const boxes = children.map(getNodeBox)
  const minX = Math.min(...boxes.map((b) => b.x)) - padding
  const minY = Math.min(...boxes.map((b) => b.y)) - (padding + 12)
  const maxX = Math.max(...boxes.map((b) => b.x + b.width)) + padding
  const maxY = Math.max(...boxes.map((b) => b.y + b.height)) + padding

  const width = Math.max(200, Math.round(maxX - minX))
  const height = Math.max(140, Math.round(maxY - minY))
  return {
    ...frame,
    position: { x: Math.round(minX), y: Math.round(minY) },
    width,
    height,
    style: { ...frame.style, width, height },
  }
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  margin = 24
): boolean {
  return !(
    a.x + a.width + margin <= b.x ||
    b.x + b.width + margin <= a.x ||
    a.y + a.height + margin <= b.y ||
    b.y + b.height + margin <= a.y
  )
}

function findOpenPositionNear(
  existingNodes: CanvasNodeLike[],
  width: number,
  height: number,
  preferredX: number,
  preferredY: number
): { x: number; y: number } {
  const obstacles = existingNodes
    .filter((n) => readString(n.data?.shape) !== 'frame')
    .map(getNodeBox)

  const candidate = { x: preferredX, y: preferredY, width, height }
  if (!obstacles.some((o) => boxesOverlap(candidate, o))) {
    return { x: preferredX, y: preferredY }
  }

  // Probe symmetric offsets around preferred position so nodes stay close to anchor
  const stepX = 260
  const stepY = 160
  const axisOffsets = (ring: number): number[] => {
    const offsets = [0]
    for (let k = 1; k <= ring; k++) {
      offsets.push(k, -k)
    }
    return offsets
  }
  for (let ring = 1; ring <= 6; ring++) {
    for (const dy of axisOffsets(ring)) {
      for (const dx of axisOffsets(ring)) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
        const test = {
          x: clampCoordinate(preferredX + dx * stepX, preferredX),
          y: clampCoordinate(preferredY + dy * stepY, preferredY),
          width,
          height,
        }
        if (!obstacles.some((o) => boxesOverlap(test, o))) {
          return { x: test.x, y: test.y }
        }
      }
    }
  }
  return { x: preferredX, y: preferredY }
}

function deoverlapArchitectureNodes(nodes: CanvasNodeLike[]): CanvasNodeLike[] {
  const placed: CanvasNodeLike[] = []
  return nodes.map((node) => {
    const shape = readString(node.data?.shape) ?? 'rectangle'
    if (shape === 'frame' || shape === 'freehand' || shape === 'text') {
      placed.push(node)
      return node
    }
    const box = getNodeBox(node)
    const open = findOpenPositionNear(placed, box.width, box.height, box.x, box.y)
    const nextNode = open.x === box.x && open.y === box.y ? node : { ...node, position: open }
    placed.push(nextNode)
    return nextNode
  })
}

function reorderNodesTiered(
  nodes: CanvasNodeLike[],
  targetIds: Set<string>,
  action: 'front' | 'forward' | 'backward' | 'back'
): CanvasNodeLike[] {
  if (targetIds.size === 0 || nodes.length === 0) return nodes

  const getZ = (n: CanvasNodeLike) =>
    typeof n.zIndex === 'number' ? n.zIndex : readString(n.data?.shape) === 'frame' ? -10 : 0

  const reorderTier = (tier: CanvasNodeLike[]): CanvasNodeLike[] => {
    if (tier.length <= 1) return tier
    const selected = tier.filter((n) => targetIds.has(n.id))
    if (selected.length === 0) return tier
    const rest = tier.filter((n) => !targetIds.has(n.id))
    if (action === 'front') return [...rest, ...selected]
    if (action === 'back') return [...selected, ...rest]
    const next = [...tier]
    if (action === 'forward') {
      for (let i = next.length - 2; i >= 0; i -= 1) {
        if (targetIds.has(next[i].id) && !targetIds.has(next[i + 1].id)) {
          ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
        }
      }
      return next
    }
    for (let i = 1; i < next.length; i += 1) {
      if (targetIds.has(next[i].id) && !targetIds.has(next[i - 1].id)) {
        ;[next[i], next[i - 1]] = [next[i - 1], next[i]]
      }
    }
    return next
  }

  const indexed = nodes.map((node, index) => ({ node, index, z: getZ(node) }))
  const frames = reorderTier(
    indexed
      .filter((e) => readString(e.node.data?.shape) === 'frame')
      .sort((a, b) => a.z - b.z || a.index - b.index)
      .map((e) => e.node)
  )
  const foreground = reorderTier(
    indexed
      .filter((e) => readString(e.node.data?.shape) !== 'frame')
      .sort((a, b) => a.z - b.z || a.index - b.index)
      .map((e) => e.node)
  )

  const zMap = new Map<string, number>()
  const frameBase = -10 - frames.length
  frames.forEach((n, idx) => zMap.set(n.id, frameBase + idx))
  foreground.forEach((n, idx) => zMap.set(n.id, idx))

  return [...frames, ...foreground].map((n) => ({
    ...n,
    zIndex: zMap.get(n.id) ?? 0,
  }))
}

function alignNodesList(
  nodes: CanvasNodeLike[],
  targetIds: Set<string>,
  alignment: string
): CanvasNodeLike[] {
  const targets = nodes.filter((n) => targetIds.has(n.id) && !n.data?.locked)
  if (targets.length < 2) return nodes
  const boxes = targets.map((n) => ({ id: n.id, ...getNodeBox(n) }))
  const minX = Math.min(...boxes.map((b) => b.x))
  const maxRight = Math.max(...boxes.map((b) => b.x + b.width))
  const centerX = (minX + maxRight) / 2
  const minY = Math.min(...boxes.map((b) => b.y))
  const maxBottom = Math.max(...boxes.map((b) => b.y + b.height))
  const centerY = (minY + maxBottom) / 2
  const byId = new Map(boxes.map((b) => [b.id, b]))

  return nodes.map((node) => {
    const box = byId.get(node.id)
    if (!box) return node
    let x = box.x
    let y = box.y
    if (alignment === 'left') x = minX
    else if (alignment === 'center') x = centerX - box.width / 2
    else if (alignment === 'right') x = maxRight - box.width
    else if (alignment === 'top') y = minY
    else if (alignment === 'middle') y = centerY - box.height / 2
    else if (alignment === 'bottom') y = maxBottom - box.height
    return { ...node, position: { x: Math.round(x), y: Math.round(y) } }
  })
}

function distributeNodesList(
  nodes: CanvasNodeLike[],
  targetIds: Set<string>,
  axis: 'horizontal' | 'vertical'
): CanvasNodeLike[] {
  const targets = nodes.filter((n) => targetIds.has(n.id) && !n.data?.locked)
  if (targets.length < 3) return nodes
  const items = targets.map((n) => ({ node: n, box: getNodeBox(n) }))
  const posMap = new Map<string, { x: number; y: number }>()

  if (axis === 'horizontal') {
    const sorted = [...items].sort((a, b) => a.box.x - b.box.x)
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const totalSpan = last.box.x + last.box.width - first.box.x
    const occupied = sorted.reduce((sum, i) => sum + i.box.width, 0)
    const gap = (totalSpan - occupied) / (sorted.length - 1)
    let cursorX = first.box.x
    for (const item of sorted) {
      posMap.set(item.node.id, { x: Math.round(cursorX), y: item.box.y })
      cursorX += item.box.width + gap
    }
  } else {
    const sorted = [...items].sort((a, b) => a.box.y - b.box.y)
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const totalSpan = last.box.y + last.box.height - first.box.y
    const occupied = sorted.reduce((sum, i) => sum + i.box.height, 0)
    const gap = (totalSpan - occupied) / (sorted.length - 1)
    let cursorY = first.box.y
    for (const item of sorted) {
      posMap.set(item.node.id, { x: item.box.x, y: Math.round(cursorY) })
      cursorY += item.box.height + gap
    }
  }

  return nodes.map((n) => {
    const nextPos = posMap.get(n.id)
    return nextPos ? { ...n, position: nextPos } : n
  })
}

/**
 * Kahn-style layered layout (B2): a node is only assigned its final level once
 * all of its predecessors have settled, so the queue can never re-process a
 * node. Nodes stuck in cycles (or downstream of one) are placed in a single
 * trailing layer ordered by their current y instead of looping forever.
 * Preserves locked nodes, frames, text notes, and freehand drawings, and
 * re-fits any existing frames around their enclosed children afterward.
 */
function computeLayeredLayout(
  nodes: CanvasNodeLike[],
  edges: CanvasEdgeLike[],
  direction: 'TB' | 'LR' = 'TB',
  subsetIds?: Set<string>
): { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } {
  if (nodes.length === 0) return { nodes, edges }

  // Record which nodes were enclosed in each frame prior to layout so frames can re-fit cleanly.
  const frameEnclosedMap = new Map<string, Set<string>>()
  for (const n of nodes) {
    if (readString(n.data?.shape) === 'frame' && !n.data?.locked) {
      const enclosed = findEnclosedChildIds(n, nodes)
      if (enclosed.length > 0) {
        frameEnclosedMap.set(n.id, new Set(enclosed))
      }
    }
  }

  const candidates = nodes.filter((n) => {
    if (isLayoutStaticNode(n)) return false
    if (subsetIds && subsetIds.size > 0 && !subsetIds.has(n.id)) return false
    return true
  })

  if (candidates.length === 0) return { nodes, edges }

  const candidateIds = new Set(candidates.map((n) => n.id))
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const n of candidates) {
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

  const positioned = new Map<string, { x: number; y: number }>()
  let maxLevel = -1

  const layers = new Map<number, CanvasNodeLike[]>()
  for (const n of candidates) {
    if (!settled.has(n.id)) continue
    const lvl = level.get(n.id) ?? 0
    if (lvl > maxLevel) maxLevel = lvl
    if (!layers.has(lvl)) layers.set(lvl, [])
    layers.get(lvl)!.push(n)
  }

  const cyclic = candidates
    .filter((n) => !settled.has(n.id))
    .sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0))
  if (cyclic.length > 0) {
    layers.set(maxLevel + 1, cyclic)
  }

  const sortedLevels = Array.from(layers.keys()).sort((a, b) => a - b)
  const isSubsetLayout =
    Boolean(subsetIds && subsetIds.size > 0) &&
    candidates.length < nodes.filter((n) => !isLayoutStaticNode(n)).length
  const anchorX = isSubsetLayout
    ? Math.min(...candidates.map((n) => clampCoordinate(n.position?.x, 100)))
    : 100
  const anchorY = isSubsetLayout
    ? Math.min(...candidates.map((n) => clampCoordinate(n.position?.y, 100)))
    : 100

  const colGap = 110
  const rowGap = 80
  const layerSpan = sortedLevels.map((lvl) => {
    const row = layers.get(lvl)!
    const maxW = Math.max(150, ...row.map((n) => getNodeBox(n).width))
    const maxH = Math.max(70, ...row.map((n) => getNodeBox(n).height))
    const totalH =
      row.reduce((acc, n) => acc + Math.max(70, getNodeBox(n).height), 0) +
      Math.max(0, row.length - 1) * rowGap
    const totalW =
      row.reduce((acc, n) => acc + Math.max(150, getNodeBox(n).width), 0) +
      Math.max(0, row.length - 1) * colGap
    return { lvl, row, maxW, maxH, totalH, totalW }
  })

  const maxCrossSpan = Math.max(
    ...layerSpan.map((s) => (direction === 'LR' ? s.totalH : s.totalW)),
    0
  )

  let majorCursor = direction === 'LR' ? anchorX : anchorY
  for (const spec of layerSpan) {
    const crossStart =
      (direction === 'LR' ? anchorY : anchorX) +
      (maxCrossSpan - (direction === 'LR' ? spec.totalH : spec.totalW)) / 2
    let crossCursor = crossStart
    for (const n of spec.row) {
      const box = getNodeBox(n)
      if (direction === 'LR') {
        positioned.set(n.id, { x: Math.round(majorCursor), y: Math.round(crossCursor) })
        crossCursor += Math.max(70, box.height) + rowGap
      } else {
        positioned.set(n.id, { x: Math.round(crossCursor), y: Math.round(majorCursor) })
        crossCursor += Math.max(150, box.width) + colGap
      }
    }
    majorCursor += direction === 'LR' ? spec.maxW + colGap : spec.maxH + rowGap
  }

  let nextNodes: CanvasNodeLike[] = nodes.map((n) => ({
    ...n,
    position: positioned.get(n.id) || n.position,
  }))

  // Re-fit frames that enclosed laid-out nodes
  if (frameEnclosedMap.size > 0) {
    nextNodes = nextNodes.map((n) => {
      const childSet = frameEnclosedMap.get(n.id)
      return childSet ? fitFrameAroundNodeIds(n, childSet, nextNodes) : n
    })
  }

  const nodeById = new Map(nextNodes.map((n) => [n.id, n]))
  const nextEdges = edges.map((e) => {
    if (!candidateIds.has(e.source) || !candidateIds.has(e.target)) return e
    const src = nodeById.get(e.source)
    const tgt = nodeById.get(e.target)
    if (!src || !tgt) return e
    const handles = resolveOptimalHandlesForNodes(src, tgt)
    return { ...e, ...handles }
  })

  return { nodes: nextNodes, edges: nextEdges }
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

export interface ExecuteToolOptions {
  viewportCenter?: { x: number; y: number }
}

export function executeCanvasToolCall(
  state: CanvasGraphState,
  toolName: string,
  rawArgs: unknown,
  stepIndex: number,
  options?: ExecuteToolOptions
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

      const encloseMap = new Map<string, string[]>()
      nodes = uniqueRawNodes.map((raw, i) => {
        const normalized = normalizeNode(raw, i)
        const rec = asRecord(raw)
        const encloseIds = readStringArray(rec?.encloseIds)
        if (normalized.data.shape === 'frame' && encloseIds.length > 0) {
          encloseMap.set(normalized.id, encloseIds)
        }
        return normalized
      })

      nodes = deoverlapArchitectureNodes(nodes)

      if (encloseMap.size > 0) {
        nodes = nodes.map((n) => {
          const targetIds = encloseMap.get(n.id)
          return targetIds ? fitFrameAroundNodeIds(n, new Set(targetIds), nodes) : n
        })
      }

      const nodeById = new Map(nodes.map((n) => [n.id, n]))
      edges = []
      for (let i = 0; i < uniqueRawEdges.length; i++) {
        const normalized = normalizeEdge(uniqueRawEdges[i], i, nodeById)
        if (
          !normalized.source ||
          !normalized.target ||
          normalized.source === normalized.target ||
          !nodeById.has(normalized.source) ||
          !nodeById.has(normalized.target)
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
      const addedNodes: CanvasNodeLike[] = []
      const skippedIds: string[] = []
      const encloseMap = new Map<string, string[]>()
      const vp =
        options?.viewportCenter &&
        Number.isFinite(options.viewportCenter.x) &&
        Number.isFinite(options.viewportCenter.y)
          ? options.viewportCenter
          : null

      for (let i = 0; i < incoming.length; i++) {
        const rec = asRecord(incoming[i])
        const normalized = normalizeNode(incoming[i], nodes.length + i)
        if (existingIds.has(normalized.id)) {
          skippedIds.push(normalized.id)
          continue
        }

        const shape = readString(normalized.data.shape) ?? 'rectangle'
        const encloseIds = readStringArray(rec?.encloseIds)
        if (shape === 'frame' && encloseIds.length > 0) {
          encloseMap.set(normalized.id, encloseIds)
        } else if (shape !== 'frame') {
          const box = getNodeBox(normalized)
          const posRec = asRecord(rec?.position)
          const hasExplicitX = readNumber(posRec?.x ?? rec?.x) !== null
          const hasExplicitY = readNumber(posRec?.y ?? rec?.y) !== null
          const prefX =
            !hasExplicitX && vp ? Math.round(vp.x - box.width / 2 + (i % 3) * 260) : box.x
          const prefY =
            !hasExplicitY && vp
              ? Math.round(vp.y - box.height / 2 + Math.floor(i / 3) * 160)
              : box.y
          const openPos = findOpenPositionNear(nodes, box.width, box.height, prefX, prefY)
          normalized.position = openPos
        }

        nodes.push(normalized)
        addedNodes.push(normalized)
        existingIds.add(normalized.id)
        addedCount++
      }

      if (encloseMap.size > 0) {
        nodes = nodes.map((n) => {
          const targetIds = encloseMap.get(n.id)
          return targetIds ? fitFrameAroundNodeIds(n, new Set(targetIds), nodes) : n
        })
      }

      const failed = addedCount === 0 && incoming.length > 0
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Added ${addedCount} ${addedCount === 1 ? 'component' : 'components'}`,
          status: failed ? 'failed' : 'done',
          ...(failed
            ? { detail: `All provided node IDs already exist: ${skippedIds.join(', ')}` }
            : {}),
        },
        output: JSON.stringify({
          ok: !failed,
          added: addedCount,
          addedIds: addedNodes.map((n) => n.id),
          ...(skippedIds.length > 0 ? { skippedIds } : {}),
          ...(failed ? { error: `Node IDs already exist: ${skippedIds.join(', ')}` } : {}),
        }),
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
      const skippedLocked: string[] = []
      const missingIds: string[] = []
      const encloseMap = new Map<string, string[]>()
      const layerRequests = new Map<string, 'front' | 'forward' | 'backward' | 'back'>()

      for (const id of byId.keys()) {
        if (!nodes.some((n) => n.id === id)) missingIds.push(id)
      }

      nodes = nodes.map((n) => {
        const u = byId.get(n.id)
        if (!u) return n
        if (n.data?.locked && u.locked !== false) {
          skippedLocked.push(n.id)
          return n
        }

        updatedCount++
        const prevShape = readString(n.data?.shape) || 'rectangle'
        const nextShapeRaw = readString(u.shape)
        const nextShape = nextShapeRaw && VALID_SHAPES.has(nextShapeRaw) ? nextShapeRaw : prevShape
        const nextColorRaw = readString(u.color)
        const nextColor =
          nextColorRaw && VALID_COLORS.has(nextColorRaw)
            ? nextColorRaw
            : readString(n.data?.color) || 'default'

        const nextLabel = readText(u.label)
        const nextFontSize = readString(u.fontSize)
        const nextTextAlign = readString(u.textAlign)
        const nextBorderStyle = readString(u.borderStyle)
        const nextFillStyle = readString(u.fillStyle)
        const nextRoughness = normalizeRoughness(u.roughness)
        const nextRoundness = readString(u.roundness)
        const nextStrokeWidth = normalizeStrokeWidth(u.strokeWidth)
        const nextStrokeColor = resolveStrokeColor(
          u.strokeColor,
          nextShape === 'text' ? 'text' : 'node'
        )
        const paletteSyncStrokeColor =
          !nextStrokeColor &&
          nextColorRaw &&
          VALID_COLORS.has(nextColorRaw) &&
          (n.data?.strokeColor || nextShape === 'text')
            ? resolveStrokeColor(nextColor, nextShape === 'text' ? 'text' : 'node')
            : null
        const nextOpacity = normalizeOpacity(u.opacity)

        const curBox = getNodeBox(n)
        const defaults = getDefaultNodeStyle(nextShape)
        const hasExplicitWidth = readNumber(u.width) !== null
        const hasExplicitHeight = readNumber(u.height) !== null
        const sizeChanged =
          hasExplicitWidth ||
          hasExplicitHeight ||
          (nextShape !== prevShape && nextShape === 'frame')
        const width = hasExplicitWidth
          ? clampDimension(u.width, curBox.width, nextShape === 'frame' ? 200 : 48)
          : nextShape !== prevShape && nextShape === 'frame'
            ? Math.max(defaults.width, curBox.width)
            : (readNumber(n.style?.width) ??
              readNumber(n.width) ??
              (hasExplicitHeight ? curBox.width : undefined))
        const height = hasExplicitHeight
          ? clampDimension(u.height, curBox.height, nextShape === 'frame' ? 140 : 28)
          : nextShape !== prevShape && nextShape === 'frame'
            ? Math.max(defaults.height, curBox.height)
            : (readNumber(n.style?.height) ??
              readNumber(n.height) ??
              (hasExplicitWidth ? curBox.height : undefined))

        const encloseIds = readStringArray(u.encloseIds)
        if (nextShape === 'frame' && encloseIds.length > 0) {
          encloseMap.set(n.id, encloseIds)
        }

        const rawLayer = readString(u.layer)
        if (
          rawLayer === 'front' ||
          rawLayer === 'forward' ||
          rawLayer === 'backward' ||
          rawLayer === 'back'
        ) {
          layerRequests.set(n.id, rawLayer)
        }

        const nextZIndex =
          nextShape === 'frame'
            ? typeof n.zIndex === 'number' && n.zIndex < 0
              ? n.zIndex
              : -10
            : prevShape === 'frame' && typeof n.zIndex === 'number' && n.zIndex < 0
              ? 0
              : n.zIndex

        return {
          ...n,
          type: getNodeTypeForShape(nextShape),
          position: {
            x: clampCoordinate(u.x, clampCoordinate(n.position?.x, 100)),
            y: clampCoordinate(u.y, clampCoordinate(n.position?.y, 100)),
          },
          ...(sizeChanged && width !== undefined && height !== undefined
            ? {
                style: { ...n.style, width, height },
                width,
                height,
              }
            : width !== undefined && height !== undefined
              ? {
                  style: { ...n.style, width, height },
                  ...(nextShape === 'frame' ? { width, height } : {}),
                }
              : {}),
          ...(nextZIndex !== undefined ? { zIndex: nextZIndex } : {}),
          data: {
            ...n.data,
            ...(nextLabel !== null ? { label: truncate(unescapeDslText(nextLabel), 120) } : {}),
            shape: nextShape,
            color: nextColor,
            ...(nextFontSize && VALID_FONT_SIZES.has(nextFontSize)
              ? { fontSize: nextFontSize }
              : {}),
            ...(nextTextAlign && VALID_TEXT_ALIGNS.has(nextTextAlign)
              ? { textAlign: nextTextAlign }
              : {}),
            ...(nextBorderStyle && VALID_BORDER_STYLES.has(nextBorderStyle)
              ? { borderStyle: nextBorderStyle }
              : {}),
            ...(nextFillStyle && VALID_FILL_STYLES.has(nextFillStyle)
              ? { fillStyle: nextFillStyle }
              : {}),
            ...(nextRoughness !== null ? { roughness: nextRoughness } : {}),
            ...(nextRoundness && VALID_ROUNDNESS.has(nextRoundness)
              ? { roundness: nextRoundness }
              : {}),
            ...(nextStrokeWidth !== null ? { strokeWidth: nextStrokeWidth } : {}),
            ...(nextStrokeColor
              ? { strokeColor: nextStrokeColor }
              : paletteSyncStrokeColor
                ? { strokeColor: paletteSyncStrokeColor }
                : {}),
            ...(nextOpacity !== null ? { opacity: nextOpacity } : {}),
            ...(typeof u.locked === 'boolean' ? { locked: u.locked } : {}),
          },
        }
      })

      if (encloseMap.size > 0) {
        nodes = nodes.map((n) => {
          const targetIds = encloseMap.get(n.id)
          return targetIds ? fitFrameAroundNodeIds(n, new Set(targetIds), nodes) : n
        })
      }

      if (layerRequests.size > 0) {
        for (const action of ['front', 'forward', 'backward', 'back'] as const) {
          const ids = new Set(
            Array.from(layerRequests.entries())
              .filter(([, act]) => act === action)
              .map(([id]) => id)
          )
          if (ids.size > 0) {
            nodes = reorderNodesTiered(nodes, ids, action)
          }
        }
      }

      const allSkipped = updatedCount === 0 && updates.length > 0
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Updated ${updatedCount} ${updatedCount === 1 ? 'component' : 'components'}`,
          status: allSkipped ? 'failed' : 'done',
          ...(allSkipped
            ? {
                detail:
                  skippedLocked.length > 0
                    ? `Skipped locked nodes: ${skippedLocked.join(', ')}`
                    : `Nodes not found: ${missingIds.join(', ')}`,
              }
            : {}),
        },
        output: JSON.stringify({
          ok: !allSkipped,
          updated: updatedCount,
          ...(skippedLocked.length > 0 ? { skippedLocked } : {}),
          ...(missingIds.length > 0 ? { missingIds } : {}),
        }),
      }
    }

    case 'remove_nodes': {
      const toRemove = new Set(
        (Array.isArray(args.nodeIds) ? args.nodeIds : []).map((id) => readText(id) ?? '')
      )
      const respectLocked = Boolean(args.respectLocked) && !Boolean(args.force)
      const skippedLocked: string[] = []
      const removedIds = new Set<string>()

      nodes = nodes.filter((n) => {
        if (!toRemove.has(n.id)) return true
        if (respectLocked && n.data?.locked) {
          skippedLocked.push(n.id)
          return true
        }
        removedIds.add(n.id)
        return false
      })
      edges = edges.filter((e) => !removedIds.has(e.source) && !removedIds.has(e.target))
      const removed = removedIds.size
      const failed = respectLocked && removed === 0 && skippedLocked.length > 0

      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Removed ${removed} ${removed === 1 ? 'component' : 'components'}`,
          status: failed ? 'failed' : 'done',
          ...(failed ? { detail: `Nodes are locked: ${skippedLocked.join(', ')}` } : {}),
        },
        output: JSON.stringify({
          ok: !failed,
          removed,
          ...(skippedLocked.length > 0 ? { skippedLocked } : {}),
        }),
      }
    }

    case 'connect_nodes': {
      const incoming: unknown[] = Array.isArray(args.edges) ? args.edges : []
      const nodeById = new Map(nodes.map((n) => [n.id, n]))
      const pairKey = (source: string, target: string) => `${source}->${target}`
      const existingPairs = new Set(edges.map((e) => pairKey(e.source, e.target)))
      const usedEdgeIds = new Set(edges.map((e) => e.id))
      let addedCount = 0
      let skippedCount = 0
      for (let i = 0; i < incoming.length; i++) {
        const normalized = normalizeEdge(incoming[i], edges.length + i, nodeById)
        // Validate endpoints, reject self/duplicate connections (B8).
        if (
          !normalized.source ||
          !normalized.target ||
          normalized.source === normalized.target ||
          !nodeById.has(normalized.source) ||
          !nodeById.has(normalized.target) ||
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
      const failed = addedCount === 0 && incoming.length > 0
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Wired ${addedCount} ${addedCount === 1 ? 'connection' : 'connections'}${
            skippedCount > 0 ? `, skipped ${skippedCount}` : ''
          }`,
          status: failed ? 'failed' : 'done',
          ...(failed
            ? {
                detail:
                  'No edges could be wired (check that source/target node IDs exist and are not duplicates).',
              }
            : {}),
        },
        output: JSON.stringify({ ok: !failed, added: addedCount, skipped: skippedCount }),
      }
    }

    case 'update_edges': {
      const updates: unknown[] = Array.isArray(args.updates) ? args.updates : []
      const nodeById = new Map(nodes.map((n) => [n.id, n]))
      const byId = new Map<string, Record<string, unknown>>()
      for (const u of updates) {
        const record = asRecord(u)
        const id = readText(record?.id)
        if (record && id) byId.set(id, record)
      }
      const missingIds: string[] = []
      for (const id of byId.keys()) {
        if (!edges.some((e) => e.id === id)) missingIds.push(id)
      }

      let updatedCount = 0
      edges = edges.map((e) => {
        const u = byId.get(e.id)
        if (!u) return e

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
        const nextStrokeColor = resolveStrokeColor(u.strokeColor, 'edge')
        const nextStrokeWidth = normalizeStrokeWidth(u.strokeWidth)

        let nextSource = e.source
        let nextTarget = e.target
        let nextSourceHandle = e.sourceHandle
        let nextTargetHandle = e.targetHandle

        const reqSource = readText(u.source)
        const reqTarget = readText(u.target)
        const candidateSource = reqSource && nodeById.has(reqSource) ? reqSource : nextSource
        const candidateTarget = reqTarget && nodeById.has(reqTarget) ? reqTarget : nextTarget
        const endpointsChanged = candidateSource !== nextSource || candidateTarget !== nextTarget
        if (endpointsChanged && candidateSource === candidateTarget) {
          return e // Reject self-loop rewire
        }
        nextSource = candidateSource
        nextTarget = candidateTarget

        const explicitSrcHandle = Boolean(readString(u.sourceHandle))
        const explicitTgtHandle = Boolean(readString(u.targetHandle))
        if (explicitSrcHandle) {
          nextSourceHandle = normalizeHandle(u.sourceHandle, 'source')
        }
        if (explicitTgtHandle) {
          nextTargetHandle = normalizeHandle(u.targetHandle, 'target')
        }
        if (endpointsChanged && !explicitSrcHandle && !explicitTgtHandle) {
          const sNode = nodeById.get(nextSource)
          const tNode = nodeById.get(nextTarget)
          if (sNode && tNode) {
            const opt = resolveOptimalHandlesForNodes(sNode, tNode)
            nextSourceHandle = opt.sourceHandle
            nextTargetHandle = opt.targetHandle
          }
        }

        if (u.reverse === true) {
          const prevSource = nextSource
          const prevTarget = nextTarget
          const prevSrcHandle = nextSourceHandle
          const prevTgtHandle = nextTargetHandle
          nextSource = prevTarget
          nextTarget = prevSource
          nextSourceHandle = prevTgtHandle ? normalizeHandle(prevTgtHandle, 'source') : undefined
          nextTargetHandle = prevSrcHandle ? normalizeHandle(prevSrcHandle, 'target') : undefined
        }

        updatedCount++
        return {
          ...e,
          source: nextSource,
          target: nextTarget,
          ...(nextSourceHandle ? { sourceHandle: nextSourceHandle } : {}),
          ...(nextTargetHandle ? { targetHandle: nextTargetHandle } : {}),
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
            ...(nextStrokeColor ? { strokeColor: nextStrokeColor } : {}),
            ...(nextStrokeWidth !== null ? { strokeWidth: Math.min(6, nextStrokeWidth) } : {}),
            ...(typeof u.animated === 'boolean' ? { animated: u.animated } : {}),
            arrowType,
          },
        }
      })
      const failed = updatedCount === 0 && updates.length > 0
      return {
        state: { nodes, edges },
        step: {
          id: stepId,
          tool: toolName,
          label: `Updated ${updatedCount} ${updatedCount === 1 ? 'connection' : 'connections'}`,
          status: failed ? 'failed' : 'done',
          ...(failed ? { detail: 'No matching valid edge updates found.' } : {}),
        },
        output: JSON.stringify({
          ok: !failed,
          updated: updatedCount,
          ...(missingIds.length > 0 ? { missingIds } : {}),
        }),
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
      const vp =
        options?.viewportCenter &&
        Number.isFinite(options.viewportCenter.x) &&
        Number.isFinite(options.viewportCenter.y)
          ? options.viewportCenter
          : null
      const defaultX = vp ? Math.round(vp.x - 110) : 100
      const defaultY = vp ? Math.round(vp.y - 32) : 40
      const annotation = normalizeNode(
        {
          id: uniqueId,
          label: readText(args.label) || 'Architecture Note',
          shape: 'text',
          color: readString(args.color) || 'default',
          x: readNumber(args.x) ?? defaultX,
          y: readNumber(args.y) ?? defaultY,
          fontSize: readString(args.fontSize) || 'lg',
          textAlign: readString(args.textAlign) || 'center',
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
      const subsetArr = readStringArray(args.nodeIds)
      const subsetIds = new Set(
        subsetArr.length > 0
          ? subsetArr
          : nodes.filter((n) => !isLayoutStaticNode(n)).map((n) => n.id)
      )
      const align = readString(args.align)
      const distribute = readString(args.distribute)

      if (
        (align && VALID_ALIGNMENTS.has(align)) ||
        (distribute && VALID_DISTRIBUTE_AXES.has(distribute))
      ) {
        if (align && VALID_ALIGNMENTS.has(align)) {
          nodes = alignNodesList(nodes, subsetIds, align)
        }
        if (distribute === 'horizontal' || distribute === 'vertical') {
          nodes = distributeNodesList(nodes, subsetIds, distribute)
        }
        const actionsLabel = [
          align ? `aligned ${align}` : null,
          distribute ? `distributed ${distribute}` : null,
        ]
          .filter(Boolean)
          .join(' & ')
        return {
          state: { nodes, edges },
          step: {
            id: stepId,
            tool: toolName,
            label: `Tidy (${actionsLabel}) on ${subsetIds.size} nodes`,
            status: 'done',
          },
          output: JSON.stringify({ ok: true, align, distribute, count: subsetIds.size }),
        }
      }

      const laidOut = computeLayeredLayout(
        nodes,
        edges,
        dir,
        subsetArr.length > 0 ? subsetIds : undefined
      )
      nodes = laidOut.nodes
      edges = laidOut.edges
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
