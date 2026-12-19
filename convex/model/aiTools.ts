import {
  AI_DEFAULT_NODE_SIZES,
  ALIGNMENT_KINDS,
  BORDER_STYLES,
  DISTRIBUTE_AXES,
  EDGE_ARROW_TYPES,
  EDGE_LINE_STYLES,
  EDGE_LINE_TYPES,
  EDGE_ROUNDNESS_VALUES,
  FILL_STYLES,
  FONT_SIZES,
  LAYER_ORDER_ACTIONS,
  NODE_COLOR_KEYS,
  NODE_COORD_LIMIT,
  NODE_SHAPES,
  TEXT_ALIGNS,
  alignNodes,
  clampCoordinate,
  computeLayeredLayout,
  deoverlapArchitectureNodes,
  distributeNodes,
  findOpenPositionNear,
  fitFrameAroundNodeIds,
  getDefaultNodeSize,
  getNodeBox,
  getNodeTypeForShape,
  isLayoutStaticNode,
  normalizeOpacity,
  reorderNodesTiered,
  resolveOptimalHandles,
  resolveStrokeColor,
  type GraphEdgeLike,
  type GraphNodeLike,
  type LayerOrderAction,
} from '../lib/canvasGraph'

export {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  CF_CANVAS_TOOLS,
  getEffortConfig,
} from './aiToolSchemas'

export { NODE_COORD_LIMIT, clampCoordinate, normalizeOpacity }

const VALID_SHAPES = new Set<string>(NODE_SHAPES)
const VALID_COLORS = new Set<string>(NODE_COLOR_KEYS)
const VALID_LINE_STYLES = new Set<string>(EDGE_LINE_STYLES)
const VALID_LINE_TYPES = new Set<string>(EDGE_LINE_TYPES)
const VALID_ARROW_TYPES = new Set<string>(EDGE_ARROW_TYPES)
const VALID_FONT_SIZES = new Set<string>(FONT_SIZES)
const VALID_TEXT_ALIGNS = new Set<string>(TEXT_ALIGNS)
const VALID_BORDER_STYLES = new Set<string>(BORDER_STYLES)
const VALID_FILL_STYLES = new Set<string>(FILL_STYLES)
const VALID_ROUNDNESS = new Set<string>(EDGE_ROUNDNESS_VALUES)
const VALID_ALIGNMENTS = new Set<string>(ALIGNMENT_KINDS)
const VALID_DISTRIBUTE_AXES = new Set<string>(DISTRIBUTE_AXES)
const VALID_LAYER_ACTIONS = new Set<string>(LAYER_ORDER_ACTIONS)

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
export interface CanvasNodeLike extends GraphNodeLike {
  style?: { width?: number; height?: number }
  label?: unknown
  data: Record<string, unknown>
}

export interface CanvasEdgeLike extends GraphEdgeLike {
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

export interface ExecuteToolOptions {
  viewportCenter?: { x: number; y: number }
}

export interface ToolExecutionResult {
  state: CanvasGraphState
  step: CanvasToolStep
  output: string
  summary?: string
}

// --- Narrowing helpers for untrusted tool-call input (no `any`) ---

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

function clampDimension(raw: unknown, fallback: number, min: number, max = 4000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, Math.round(raw)))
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

function truncate(value: string, maxLength: number): string {
  return value.slice(0, maxLength)
}

function validViewportCenter(options?: ExecuteToolOptions): { x: number; y: number } | null {
  const vp = options?.viewportCenter
  return vp && Number.isFinite(vp.x) && Number.isFinite(vp.y) ? vp : null
}

// --- Compact DSL escaping ---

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
 * Maps a handle to `<side>-<kind>` for the requested kind so mismatched
 * model handle guesses stay valid.
 */
export function normalizeHandle(handle: unknown, kind: 'source' | 'target'): string {
  const defaultSide = kind === 'source' ? 'bottom' : 'top'
  const trimmed = readString(handle)?.trim().toLowerCase()
  if (!trimmed) return `${defaultSide}-${kind}`
  const sideMatch = trimmed.match(/^(top|bottom|left|right)(?:-(?:source|target))?$/)
  return sideMatch ? `${sideMatch[1]}-${kind}` : `${defaultSide}-${kind}`
}

/** Canonical AI node sizes per shape. */
export function getDefaultNodeStyle(shape: string): { width: number; height: number } {
  return getDefaultNodeSize(shape, AI_DEFAULT_NODE_SIZES)
}

/** Picks optimal source/target handle IDs between two AI canvas nodes. */
export function resolveOptimalHandlesForNodes(
  sourceNode: CanvasNodeLike,
  targetNode: CanvasNodeLike
): { sourceHandle: string; targetHandle: string } {
  return resolveOptimalHandles(sourceNode, targetNode, AI_DEFAULT_NODE_SIZES)
}

/** Adds default per-shape style boxes to nodes that lack explicit dimensions. */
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
  const width = clampDimension(record?.width ?? styleRecord?.width, defaults.width, shape === 'frame' ? 200 : 48)
  const height = clampDimension(
    record?.height ?? styleRecord?.height,
    defaults.height,
    shape === 'frame' ? 140 : 28
  )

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
 * to conserve Cloudflare Workers AI context window and daily Neuron budgets.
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
    const box = getNodeBox(n, AI_DEFAULT_NODE_SIZES)
    const defaults = getDefaultNodeStyle(shape)
    const extras: string[] = []
    if (n.data?.locked) extras.push('locked')
    if (selectedNodes.has(n.id)) extras.push('selected')
    if (shape === 'frame' || box.width !== defaults.width || box.height !== defaults.height) {
      if (readNumber(n.style?.width) !== null || readNumber(n.width) !== null || shape === 'frame') {
        extras.push(`${Math.round(box.width)}x${Math.round(box.height)}`)
      }
    }
    if (n.data?.fontSize && n.data.fontSize !== 'md') extras.push(`fs:${String(n.data.fontSize)}`)
    if (n.data?.textAlign && n.data.textAlign !== 'center') extras.push(`ta:${String(n.data.textAlign)}`)
    if (n.data?.borderStyle && n.data.borderStyle !== 'solid') {
      extras.push(`bd:${String(n.data.borderStyle)}`)
    }
    if (n.data?.fillStyle && n.data.fillStyle !== 'solid') extras.push(`fill:${String(n.data.fillStyle)}`)
    if (typeof n.data?.roughness === 'number' && n.data.roughness !== 1) {
      extras.push(`rough:${n.data.roughness}`)
    }
    if (n.data?.roundness && n.data.roundness !== 'round') extras.push(`round:${String(n.data.roundness)}`)
    if (typeof n.data?.opacity === 'number' && n.data.opacity < 100) extras.push(`op:${n.data.opacity}`)
    const extraStr = extras.length > 0 ? `|${extras.join(',')}` : ''
    return `${n.id}|${label}|${shape}|${color}|${box.x},${box.y}${extraStr}`
  })

  const edgeLines = (edges || []).map((e) => {
    const label = escapeDslText(readText(e.data?.label) || readText(e.label) || '')
    const lineStyle = readString(e.data?.lineStyle)
    const lineType = readString(e.data?.lineType)
    const arrowType = readString(e.data?.arrowType)
    const style = lineStyle && lineStyle !== 'solid' ? `|${lineStyle}` : ''
    const arrow = arrowType && arrowType !== 'arrow' ? `|${arrowType}` : ''
    const routing = lineType && lineType !== 'smooth' ? `|${lineType}` : ''
    const flow = e.data?.animated ? '|flow' : ''
    const sel = selectedEdges.has(e.id) ? '|selected' : ''
    return `${e.id}|${e.source}->${e.target}|${label}${style}${arrow}${routing}${flow}${sel}`
  })

  return `NODES(${nodeLines.length}):\n${nodeLines.join('\n')}\nEDGES(${edgeLines.length}):\n${edgeLines.join('\n')}`
}

// --- Tool Execution Handlers ---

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

function dedupeById(items: unknown[]): unknown[] {
  const seen = new Set<string>()
  const unique: unknown[] = []
  for (const item of items) {
    const id = readText(asRecord(item)?.id)
    if (id && seen.has(id)) continue
    if (id) seen.add(id)
    unique.push(item)
  }
  return unique
}

function applyFrameEnclosures(
  nodes: CanvasNodeLike[],
  encloseMap: Map<string, string[]>
): CanvasNodeLike[] {
  if (encloseMap.size === 0) return nodes
  return nodes.map((n) => {
    const targetIds = encloseMap.get(n.id)
    return targetIds
      ? fitFrameAroundNodeIds(n, new Set(targetIds), nodes, {
          padding: 36,
          topExtra: 12,
          sizeMap: AI_DEFAULT_NODE_SIZES,
        })
      : n
  })
}

function runSetArchitecture(
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const uniqueRawNodes = dedupeById(Array.isArray(args.nodes) ? args.nodes : [])
  const uniqueRawEdges = dedupeById(Array.isArray(args.edges) ? args.edges : [])

  const encloseMap = new Map<string, string[]>()
  let nodes = uniqueRawNodes.map((raw, i) => {
    const normalized = normalizeNode(raw, i)
    const encloseIds = readStringArray(asRecord(raw)?.encloseIds)
    if (normalized.data.shape === 'frame' && encloseIds.length > 0) {
      encloseMap.set(normalized.id, encloseIds)
    }
    return normalized
  })

  nodes = applyFrameEnclosures(deoverlapArchitectureNodes(nodes, AI_DEFAULT_NODE_SIZES), encloseMap)

  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const edges: CanvasEdgeLike[] = []
  for (let i = 0; i < uniqueRawEdges.length; i++) {
    const normalized = normalizeEdge(uniqueRawEdges[i], i, nodeById)
    if (
      !normalized.source ||
      !normalized.target ||
      normalized.source === normalized.target ||
      !nodeById.has(normalized.source) ||
      !nodeById.has(normalized.target)
    ) {
      continue
    }
    edges.push(normalized)
  }

  return {
    state: { nodes, edges },
    step: {
      id: stepId,
      tool: 'set_architecture',
      label: `Built ${nodes.length} nodes & ${edges.length} connections`,
      status: 'done',
    },
    output: JSON.stringify({ ok: true, nodes: nodes.length, edges: edges.length }),
    summary: typeof args.summary === 'string' ? args.summary : undefined,
  }
}

function runAddNodes(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string,
  options?: ExecuteToolOptions
): ToolExecutionResult {
  const incoming: unknown[] = Array.isArray(args.nodes) ? args.nodes : []
  let nodes = [...state.nodes]
  const existingIds = new Set(nodes.map((n) => n.id))
  const addedNodes: CanvasNodeLike[] = []
  const skippedIds: string[] = []
  const encloseMap = new Map<string, string[]>()
  const vp = validViewportCenter(options)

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
      const box = getNodeBox(normalized, AI_DEFAULT_NODE_SIZES)
      const posRec = asRecord(rec?.position)
      const hasExplicitX = readNumber(posRec?.x ?? rec?.x) !== null
      const hasExplicitY = readNumber(posRec?.y ?? rec?.y) !== null
      const prefX = !hasExplicitX && vp ? Math.round(vp.x - box.width / 2 + (i % 3) * 260) : box.x
      const prefY =
        !hasExplicitY && vp ? Math.round(vp.y - box.height / 2 + Math.floor(i / 3) * 160) : box.y
      normalized.position = findOpenPositionNear(
        nodes,
        box.width,
        box.height,
        prefX,
        prefY,
        AI_DEFAULT_NODE_SIZES
      )
    }

    nodes.push(normalized)
    addedNodes.push(normalized)
    existingIds.add(normalized.id)
  }

  nodes = applyFrameEnclosures(nodes, encloseMap)
  const addedCount = addedNodes.length
  const failed = addedCount === 0 && incoming.length > 0

  return {
    state: { nodes, edges: [...state.edges] },
    step: {
      id: stepId,
      tool: 'add_nodes',
      label: `Added ${addedCount} ${addedCount === 1 ? 'component' : 'components'}`,
      status: failed ? 'failed' : 'done',
      ...(failed ? { detail: `All provided node IDs already exist: ${skippedIds.join(', ')}` } : {}),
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

function runUpdateNodes(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const updates: unknown[] = Array.isArray(args.updates) ? args.updates : []
  const byId = new Map<string, Record<string, unknown>>()
  for (const u of updates) {
    const record = asRecord(u)
    const id = readText(record?.id)
    if (record && id) byId.set(id, record)
  }

  const missingIds = Array.from(byId.keys()).filter((id) => !state.nodes.some((n) => n.id === id))
  const skippedLocked: string[] = []
  const encloseMap = new Map<string, string[]>()
  const layerRequests = new Map<string, LayerOrderAction>()
  let updatedCount = 0

  let nodes = state.nodes.map((n) => {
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

    const curBox = getNodeBox(n, AI_DEFAULT_NODE_SIZES)
    const defaults = getDefaultNodeStyle(nextShape)
    const hasExplicitWidth = readNumber(u.width) !== null
    const hasExplicitHeight = readNumber(u.height) !== null
    const sizeChanged =
      hasExplicitWidth || hasExplicitHeight || (nextShape !== prevShape && nextShape === 'frame')
    const width = hasExplicitWidth
      ? clampDimension(u.width, curBox.width, nextShape === 'frame' ? 200 : 48)
      : nextShape !== prevShape && nextShape === 'frame'
        ? Math.max(defaults.width, curBox.width)
        : (readNumber(n.style?.width) ?? readNumber(n.width) ?? (hasExplicitHeight ? curBox.width : undefined))
    const height = hasExplicitHeight
      ? clampDimension(u.height, curBox.height, nextShape === 'frame' ? 140 : 28)
      : nextShape !== prevShape && nextShape === 'frame'
        ? Math.max(defaults.height, curBox.height)
        : (readNumber(n.style?.height) ?? readNumber(n.height) ?? (hasExplicitWidth ? curBox.height : undefined))

    const encloseIds = readStringArray(u.encloseIds)
    if (nextShape === 'frame' && encloseIds.length > 0) {
      encloseMap.set(n.id, encloseIds)
    }

    const rawLayer = readString(u.layer)
    if (rawLayer && VALID_LAYER_ACTIONS.has(rawLayer)) {
      layerRequests.set(n.id, rawLayer as LayerOrderAction)
    }

    const nextZIndex =
      nextShape === 'frame'
        ? typeof n.zIndex === 'number' && n.zIndex < 0
          ? n.zIndex
          : -10
        : prevShape === 'frame' && typeof n.zIndex === 'number' && n.zIndex < 0
          ? 0
          : n.zIndex

    const nextLabel = readText(u.label)
    const nextFontSize = readString(u.fontSize)
    const nextTextAlign = readString(u.textAlign)
    const nextBorderStyle = readString(u.borderStyle)
    const nextFillStyle = readString(u.fillStyle)
    const nextRoughness = normalizeRoughness(u.roughness)
    const nextRoundness = readString(u.roundness)
    const nextStrokeWidth = normalizeStrokeWidth(u.strokeWidth)
    const nextOpacity = normalizeOpacity(u.opacity)

    return {
      ...n,
      type: getNodeTypeForShape(nextShape),
      position: {
        x: clampCoordinate(u.x, clampCoordinate(n.position?.x, 100)),
        y: clampCoordinate(u.y, clampCoordinate(n.position?.y, 100)),
      },
      ...(sizeChanged && width !== undefined && height !== undefined
        ? { style: { ...n.style, width, height }, width, height }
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
        ...(nextFontSize && VALID_FONT_SIZES.has(nextFontSize) ? { fontSize: nextFontSize } : {}),
        ...(nextTextAlign && VALID_TEXT_ALIGNS.has(nextTextAlign) ? { textAlign: nextTextAlign } : {}),
        ...(nextBorderStyle && VALID_BORDER_STYLES.has(nextBorderStyle)
          ? { borderStyle: nextBorderStyle }
          : {}),
        ...(nextFillStyle && VALID_FILL_STYLES.has(nextFillStyle) ? { fillStyle: nextFillStyle } : {}),
        ...(nextRoughness !== null ? { roughness: nextRoughness } : {}),
        ...(nextRoundness && VALID_ROUNDNESS.has(nextRoundness) ? { roundness: nextRoundness } : {}),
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

  nodes = applyFrameEnclosures(nodes, encloseMap)

  if (layerRequests.size > 0) {
    for (const action of LAYER_ORDER_ACTIONS) {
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
    state: { nodes, edges: [...state.edges] },
    step: {
      id: stepId,
      tool: 'update_nodes',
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

function runRemoveNodes(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const toRemove = new Set(
    (Array.isArray(args.nodeIds) ? args.nodeIds : []).map((id) => readText(id) ?? '')
  )
  const respectLocked = Boolean(args.respectLocked) && !Boolean(args.force)
  const skippedLocked: string[] = []
  const removedIds = new Set<string>()

  const nodes = state.nodes.filter((n) => {
    if (!toRemove.has(n.id)) return true
    if (respectLocked && n.data?.locked) {
      skippedLocked.push(n.id)
      return true
    }
    removedIds.add(n.id)
    return false
  })
  const edges = state.edges.filter((e) => !removedIds.has(e.source) && !removedIds.has(e.target))
  const removed = removedIds.size
  const failed = respectLocked && removed === 0 && skippedLocked.length > 0

  return {
    state: { nodes, edges },
    step: {
      id: stepId,
      tool: 'remove_nodes',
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

function runConnectNodes(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const incoming: unknown[] = Array.isArray(args.edges) ? args.edges : []
  const nodeById = new Map(state.nodes.map((n) => [n.id, n]))
  const pairKey = (source: string, target: string) => `${source}->${target}`
  const existingPairs = new Set(state.edges.map((e) => pairKey(e.source, e.target)))
  const usedEdgeIds = new Set(state.edges.map((e) => e.id))
  const edges = [...state.edges]
  let addedCount = 0
  let skippedCount = 0

  for (let i = 0; i < incoming.length; i++) {
    const normalized = normalizeEdge(incoming[i], edges.length + i, nodeById)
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
    state: { nodes: [...state.nodes], edges },
    step: {
      id: stepId,
      tool: 'connect_nodes',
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

function runUpdateEdges(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const updates: unknown[] = Array.isArray(args.updates) ? args.updates : []
  const nodeById = new Map(state.nodes.map((n) => [n.id, n]))
  const byId = new Map<string, Record<string, unknown>>()
  for (const u of updates) {
    const record = asRecord(u)
    const id = readText(record?.id)
    if (record && id) byId.set(id, record)
  }
  const missingIds = Array.from(byId.keys()).filter((id) => !state.edges.some((e) => e.id === id))
  let updatedCount = 0

  const edges = state.edges.map((e) => {
    const u = byId.get(e.id)
    if (!u) return e

    const nextArrowRaw = readString(u.arrowType)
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
      return e
    }
    nextSource = candidateSource
    nextTarget = candidateTarget

    const explicitSrcHandle = Boolean(readString(u.sourceHandle))
    const explicitTgtHandle = Boolean(readString(u.targetHandle))
    if (explicitSrcHandle) nextSourceHandle = normalizeHandle(u.sourceHandle, 'source')
    if (explicitTgtHandle) nextTargetHandle = normalizeHandle(u.targetHandle, 'target')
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
        ...(nextLineStyle && VALID_LINE_STYLES.has(nextLineStyle) ? { lineStyle: nextLineStyle } : {}),
        ...(nextLineType && VALID_LINE_TYPES.has(nextLineType) ? { lineType: nextLineType } : {}),
        ...(nextStrokeColor ? { strokeColor: nextStrokeColor } : {}),
        ...(nextStrokeWidth !== null ? { strokeWidth: Math.min(6, nextStrokeWidth) } : {}),
        ...(typeof u.animated === 'boolean' ? { animated: u.animated } : {}),
        arrowType,
      },
    }
  })

  const failed = updatedCount === 0 && updates.length > 0
  return {
    state: { nodes: [...state.nodes], edges },
    step: {
      id: stepId,
      tool: 'update_edges',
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

function runRemoveEdges(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const toRemove = new Set(
    (Array.isArray(args.edgeIds) ? args.edgeIds : []).map((id) => readText(id) ?? '')
  )
  const edges = state.edges.filter((e) => !toRemove.has(e.id))
  const removed = state.edges.length - edges.length
  return {
    state: { nodes: [...state.nodes], edges },
    step: {
      id: stepId,
      tool: 'remove_edges',
      label: `Removed ${removed} ${removed === 1 ? 'connection' : 'connections'}`,
      status: 'done',
    },
    output: JSON.stringify({ ok: true, removed }),
  }
}

function runAnnotateCanvas(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepIndex: number,
  stepId: string,
  options?: ExecuteToolOptions
): ToolExecutionResult {
  const baseId = readText(args.id) || `note-${Date.now()}-${stepIndex}`
  const existingIds = new Set(state.nodes.map((n) => n.id))
  let uniqueId = baseId
  let suffix = 1
  while (existingIds.has(uniqueId)) {
    uniqueId = `${baseId}-${suffix++}`
  }

  const vp = validViewportCenter(options)
  const annotation = normalizeNode(
    {
      id: uniqueId,
      label: readText(args.label) || 'Architecture Note',
      shape: 'text',
      color: readString(args.color) || 'default',
      x: readNumber(args.x) ?? (vp ? Math.round(vp.x - 110) : 100),
      y: readNumber(args.y) ?? (vp ? Math.round(vp.y - 32) : 40),
      fontSize: readString(args.fontSize) || 'lg',
      textAlign: readString(args.textAlign) || 'center',
      borderStyle: 'none',
    },
    state.nodes.length
  )

  return {
    state: { nodes: [...state.nodes, annotation], edges: [...state.edges] },
    step: {
      id: stepId,
      tool: 'annotate_canvas',
      label: `Added annotation "${annotation.data.label}"`,
      status: 'done',
    },
    output: JSON.stringify({ ok: true, id: annotation.id }),
  }
}

function runAutoLayout(
  state: CanvasGraphState,
  args: Record<string, unknown>,
  stepId: string
): ToolExecutionResult {
  const dir = readString(args.direction) === 'LR' ? 'LR' : 'TB'
  const subsetArr = readStringArray(args.nodeIds)
  const subsetIds = new Set(
    subsetArr.length > 0
      ? subsetArr
      : state.nodes.filter((n) => !isLayoutStaticNode(n)).map((n) => n.id)
  )
  const align = readString(args.align)
  const distribute = readString(args.distribute)

  if (
    (align && VALID_ALIGNMENTS.has(align)) ||
    (distribute && VALID_DISTRIBUTE_AXES.has(distribute))
  ) {
    let nodes = [...state.nodes]
    if (align && VALID_ALIGNMENTS.has(align)) {
      nodes = alignNodes(nodes, subsetIds, align as (typeof ALIGNMENT_KINDS)[number], AI_DEFAULT_NODE_SIZES)
    }
    if (distribute === 'horizontal' || distribute === 'vertical') {
      nodes = distributeNodes(nodes, subsetIds, distribute, AI_DEFAULT_NODE_SIZES)
    }
    const actionsLabel = [
      align ? `aligned ${align}` : null,
      distribute ? `distributed ${distribute}` : null,
    ]
      .filter(Boolean)
      .join(' & ')
    return {
      state: { nodes, edges: [...state.edges] },
      step: {
        id: stepId,
        tool: 'auto_layout',
        label: `Tidy (${actionsLabel}) on ${subsetIds.size} nodes`,
        status: 'done',
      },
      output: JSON.stringify({ ok: true, align, distribute, count: subsetIds.size }),
    }
  }

  const laidOut = computeLayeredLayout(state.nodes, state.edges, {
    direction: dir,
    subsetIds: subsetArr.length > 0 ? subsetIds : undefined,
    colGap: 110,
    rowGap: 80,
    anchorMode: 'origin-or-subset',
    sizeMap: AI_DEFAULT_NODE_SIZES,
    frameFitOptions: { padding: 36, topExtra: 12, sizeMap: AI_DEFAULT_NODE_SIZES },
  })
  return {
    state: laidOut,
    step: {
      id: stepId,
      tool: 'auto_layout',
      label: `Auto-arranged ${laidOut.nodes.length} nodes (${dir})`,
      status: 'done',
    },
    output: JSON.stringify({ ok: true, direction: dir }),
  }
}

export function executeCanvasToolCall(
  state: CanvasGraphState,
  toolName: string,
  rawArgs: unknown,
  stepIndex: number,
  options?: ExecuteToolOptions
): ToolExecutionResult {
  const stepId = `step-${stepIndex}-${toolName}`
  const parsedArgs = parseToolArgs(rawArgs)
  if (parsedArgs === null) {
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

  switch (toolName) {
    case 'set_architecture':
      return runSetArchitecture(parsedArgs, stepId)
    case 'add_nodes':
      return runAddNodes(state, parsedArgs, stepId, options)
    case 'update_nodes':
      return runUpdateNodes(state, parsedArgs, stepId)
    case 'remove_nodes':
      return runRemoveNodes(state, parsedArgs, stepId)
    case 'connect_nodes':
      return runConnectNodes(state, parsedArgs, stepId)
    case 'update_edges':
      return runUpdateEdges(state, parsedArgs, stepId)
    case 'remove_edges':
      return runRemoveEdges(state, parsedArgs, stepId)
    case 'annotate_canvas':
      return runAnnotateCanvas(state, parsedArgs, stepIndex, stepId, options)
    case 'auto_layout':
      return runAutoLayout(state, parsedArgs, stepId)
    default:
      return {
        state,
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
