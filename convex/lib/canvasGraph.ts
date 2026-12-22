export const NODE_SHAPES = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
  'freehand',
] as const

export type NodeShape = (typeof NODE_SHAPES)[number]

/** Drawable shapes exposed to AI tools (freehand ink paths are user-only). */
export const AI_TOOL_NODE_SHAPES = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
] as const

export type NodeColor = {
  fill: string
  stroke: string
  text: string
}

export const NODE_COLOR_KEYS = [
  'default',
  'blue',
  'purple',
  'orange',
  'red',
  'pink',
  'green',
  'teal',
] as const

export type NodeColorKey = (typeof NODE_COLOR_KEYS)[number]

export const NODE_COLORS: Record<string, NodeColor> = {
  default: { fill: '#0c1a30', stroke: '#2c4260', text: '#e5e5e5' },
  blue: { fill: '#10233D', stroke: '#52A8FF', text: '#8ec8ff' },
  purple: { fill: '#261735', stroke: '#BF7AF0', text: '#d8aff8' },
  orange: { fill: '#2f1c07', stroke: '#FF990A', text: '#ffba52' },
  red: { fill: '#35161a', stroke: '#FF6166', text: '#ff9498' },
  pink: { fill: '#331626', stroke: '#F75F8F', text: '#fa94b4' },
  green: { fill: '#0f2918', stroke: '#62C073', text: '#8fdba0' },
  teal: { fill: '#072726', stroke: '#00c8d4', text: '#5ce6ef' },
}

export const SETTINGS_ACCENT_COLORS: ReadonlyArray<{
  name: string
  value: string
  colorKey: NodeColorKey
}> = [
  { name: 'Primary', value: '#5ba8dc', colorKey: 'blue' },
  { name: 'Cyan', value: '#7ecbd4', colorKey: 'teal' },
  { name: 'Purple', value: '#a855f7', colorKey: 'purple' },
  { name: 'Emerald', value: '#10b981', colorKey: 'green' },
  { name: 'Amber', value: '#f59e0b', colorKey: 'orange' },
  { name: 'Rose', value: '#f43f5e', colorKey: 'red' },
]

export function resolveSettingsColorKey(hex: string): NodeColorKey | undefined {
  return SETTINGS_ACCENT_COLORS.find((c) => c.value === hex)?.colorKey
}

export const FONT_SIZES = ['sm', 'md', 'lg'] as const
export type FontSize = (typeof FONT_SIZES)[number]

export const TEXT_ALIGNS = ['left', 'center', 'right'] as const
export type TextAlign = (typeof TEXT_ALIGNS)[number]

export const BORDER_STYLES = ['solid', 'dashed', 'dotted', 'none'] as const
export type BorderStyle = (typeof BORDER_STYLES)[number]

export const FILL_STYLES = ['solid', 'hachure', 'cross-hatch', 'none'] as const
export type FillStyle = (typeof FILL_STYLES)[number]

export type RoughnessLevel = 0 | 1 | 2

export const EDGE_ROUNDNESS_VALUES = ['sharp', 'round'] as const
export type EdgeRoundness = (typeof EDGE_ROUNDNESS_VALUES)[number]

export const EDGE_LINE_STYLES = ['solid', 'dashed', 'dotted'] as const
export type EdgeLineStyle = (typeof EDGE_LINE_STYLES)[number]

export const EDGE_LINE_TYPES = ['smooth', 'straight', 'bezier', 'step'] as const
export type EdgeLineType = (typeof EDGE_LINE_TYPES)[number]

export const EDGE_ARROW_TYPES = ['arrow', 'open', 'dot', 'both', 'none'] as const
export type EdgeArrowType = (typeof EDGE_ARROW_TYPES)[number]

export const ALIGNMENT_KINDS = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const
export type AlignmentKind = (typeof ALIGNMENT_KINDS)[number]

export const DISTRIBUTE_AXES = ['horizontal', 'vertical'] as const
export type DistributeAxis = (typeof DISTRIBUTE_AXES)[number]

export const LAYER_ORDER_ACTIONS = ['front', 'forward', 'backward', 'back'] as const
export type LayerOrderAction = (typeof LAYER_ORDER_ACTIONS)[number]

export interface CanvasToolDefaults {
  color: NodeColorKey
  fillStyle: FillStyle
  borderStyle: BorderStyle
  strokeWidth: number
  roughness: RoughnessLevel
  roundness: EdgeRoundness
  fontSize: FontSize
  textAlign: TextAlign
  opacity: number
}

export const DEFAULT_TOOL_STYLE: CanvasToolDefaults = {
  color: 'default',
  fillStyle: 'solid',
  borderStyle: 'solid',
  strokeWidth: 2,
  roughness: 1,
  roundness: 'round',
  fontSize: 'md',
  textAlign: 'center',
  opacity: 100,
}

/** Hard bounds for canvas coordinates; non-finite values are rejected. */
export const NODE_COORD_LIMIT = 100000

export type NodeSizeMap = Record<string, { width: number; height: number }> & {
  default: { width: number; height: number }
}

/** Default box sizes used when AI tools spawn nodes without explicit size. */
export const AI_DEFAULT_NODE_SIZES: NodeSizeMap = {
  frame: { width: 420, height: 280 },
  circle: { width: 80, height: 80 },
  diamond: { width: 120, height: 90 },
  text: { width: 220, height: 64 },
  default: { width: 150, height: 70 },
}

/** Default box sizes used for interactive canvas creation & geometry helpers. */
export const UI_DEFAULT_NODE_SIZES: NodeSizeMap = {
  frame: { width: 420, height: 280 },
  circle: { width: 96, height: 96 },
  diamond: { width: 132, height: 96 },
  default: { width: 160, height: 76 },
}

export interface GraphNodeLike {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  style?: unknown
  measured?: { width?: number; height?: number }
  width?: number
  height?: number
  zIndex?: number
  data?: Record<string, unknown>
}

export interface GraphEdgeLike {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

export interface NodeBox {
  x: number
  y: number
  width: number
  height: number
}

function readFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readShape(node: Pick<GraphNodeLike, 'data'>): string {
  return typeof node.data?.shape === 'string' && node.data.shape ? node.data.shape : 'rectangle'
}

/**
 * Clamps a numeric coordinate to `[-NODE_COORD_LIMIT, NODE_COORD_LIMIT]`,
 * falling back cleanly when raw input is missing or non-finite.
 */
export function clampCoordinate(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback
  const rounded = Math.round(raw)
  return Math.min(NODE_COORD_LIMIT, Math.max(-NODE_COORD_LIMIT, rounded))
}

/**
 * Normalizes opacity to canvas percentage `[10, 100]`.
 * Accepts both percentage (`10..100`) and unit decimal (`0.1..1`).
 */
export function normalizeOpacity(raw: unknown): number | null {
  const num = readFiniteNumber(raw)
  if (num === null) return null
  const pct = num > 0 && num <= 1 ? Math.round(num * 100) : Math.round(num)
  return Math.max(10, Math.min(100, pct))
}

/** Returns the canonical React Flow node type key for a shape. */
export function getNodeTypeForShape(shape: string): string {
  if (shape === 'frame') return 'frameNode'
  if (shape === 'text') return 'textNode'
  if (shape === 'freehand') return 'freehandNode'
  return 'canvasNode'
}

/** Resolves the theme-aware stroke or text color for a named palette key. */
export function resolvePaletteStrokeColor(
  colorKey: string,
  kind: 'node' | 'edge' | 'text' = 'node'
): string {
  const palette = NODE_COLORS[colorKey] || NODE_COLORS.default
  if (colorKey === 'default') {
    if (kind === 'text') return 'var(--text-primary)'
    if (kind === 'edge') return 'var(--border-subtle)'
    return palette.stroke
  }
  return kind === 'text' ? palette.text : palette.stroke
}

/**
 * Resolves either a palette color name (`'blue'`) or a safe CSS color literal
 * (`#hex`, `rgb(...)`, `var(--...)`) into its rendered stroke color string.
 */
export function resolveStrokeColor(
  raw: unknown,
  kind: 'node' | 'edge' | 'text' = 'edge'
): string | null {
  if (typeof raw !== 'string') return null
  const str = raw.trim()
  if (!str) return null
  const lower = str.toLowerCase()
  if (lower in NODE_COLORS) {
    return resolvePaletteStrokeColor(lower, kind)
  }
  if (/^(#[0-9a-f]{3,8}|rgb\(|rgba\(|var\(--)/i.test(str)) {
    return str.slice(0, 48)
  }
  return null
}

/** Looks up default node dimensions from the given shape size map. */
export function getDefaultNodeSize(
  shape: string,
  sizeMap: NodeSizeMap = UI_DEFAULT_NODE_SIZES
): { width: number; height: number } {
  return sizeMap[shape] ?? sizeMap.default
}

/**
 * Computes the resolved bounding box `{ x, y, width, height }` for a node
 * across `measured`, `style`, top-level dimensions, and fallback shape defaults.
 */
export function getNodeBox(
  node: Pick<GraphNodeLike, 'position' | 'style' | 'measured' | 'width' | 'height' | 'data'>,
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): NodeBox {
  const shape = readShape(node)
  const defaults = getDefaultNodeSize(shape, sizeMap)
  const styleObj =
    node.style && typeof node.style === 'object' && !Array.isArray(node.style)
      ? (node.style as Record<string, unknown>)
      : null
  const width =
    readFiniteNumber(node.measured?.width) ??
    readFiniteNumber(styleObj?.width) ??
    readFiniteNumber(node.width) ??
    defaults.width
  const height =
    readFiniteNumber(node.measured?.height) ??
    readFiniteNumber(styleObj?.height) ??
    readFiniteNumber(node.height) ??
    defaults.height

  return {
    x: clampCoordinate(node.position?.x, 0),
    y: clampCoordinate(node.position?.y, 0),
    width: Math.max(24, width),
    height: Math.max(24, height),
  }
}

/**
 * Returns the resolved `zIndex` of a node, keeping `frame` containers in a
 * negative background tier by default.
 */
export function getNodeZIndex(node: Pick<GraphNodeLike, 'zIndex' | 'style' | 'data'>): number {
  const topZ = readFiniteNumber(node.zIndex)
  if (topZ !== null) return topZ
  const styleObj =
    node.style && typeof node.style === 'object' && !Array.isArray(node.style)
      ? (node.style as Record<string, unknown>)
      : null
  const styleZ = readFiniteNumber(styleObj?.zIndex)
  if (styleZ !== null) return styleZ
  return readShape(node) === 'frame' ? -10 : 0
}

/** Returns true when a node must stay fixed during graph auto-layout. */
export function isLayoutStaticNode(node: Pick<GraphNodeLike, 'data'>): boolean {
  const shape = readShape(node)
  return Boolean(node.data?.locked) || shape === 'frame' || shape === 'freehand' || shape === 'text'
}

/**
 * Picks optimal source/target handle IDs between two nodes based on the vector
 * separating their centers so connectors route cleanly in TB and LR flows.
 */
export function resolveOptimalHandles(
  sourceNode: Pick<GraphNodeLike, 'position' | 'style' | 'measured' | 'width' | 'height' | 'data'>,
  targetNode: Pick<GraphNodeLike, 'position' | 'style' | 'measured' | 'width' | 'height' | 'data'>,
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): { sourceHandle: string; targetHandle: string } {
  const s = getNodeBox(sourceNode, sizeMap)
  const t = getNodeBox(targetNode, sizeMap)
  const dx = t.x + t.width / 2 - (s.x + s.width / 2)
  const dy = t.y + t.height / 2 - (s.y + s.height / 2)

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right-source', targetHandle: 'left-target' }
      : { sourceHandle: 'left-source', targetHandle: 'right-target' }
  }
  return dy >= 0
    ? { sourceHandle: 'bottom-source', targetHandle: 'top-target' }
    : { sourceHandle: 'top-source', targetHandle: 'bottom-target' }
}

/** Returns IDs of unlocked non-frame nodes whose centers lie inside `frame`. */
export function findEnclosedChildIds(
  frame: GraphNodeLike,
  allNodes: readonly GraphNodeLike[],
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): string[] {
  const fBox = getNodeBox(frame, sizeMap)
  const right = fBox.x + fBox.width
  const bottom = fBox.y + fBox.height
  return allNodes
    .filter((candidate) => {
      if (candidate.id === frame.id) return false
      if (readShape(candidate) === 'frame' || candidate.data?.locked) return false
      const cBox = getNodeBox(candidate, sizeMap)
      const cx = cBox.x + cBox.width / 2
      const cy = cBox.y + cBox.height / 2
      return cx >= fBox.x && cx <= right && cy >= fBox.y && cy <= bottom
    })
    .map((n) => n.id)
}

export interface FitFrameOptions {
  padding?: number
  topExtra?: number
  sizeMap?: NodeSizeMap
}

/** Resizes and repositions `frame` to wrap the nodes matching `targetIds`. */
export function fitFrameAroundNodeIds<T extends GraphNodeLike>(
  frame: T,
  targetIds: Set<string>,
  allNodes: readonly GraphNodeLike[],
  options?: FitFrameOptions
): T {
  const children = allNodes.filter((n) => targetIds.has(n.id) && n.id !== frame.id)
  if (children.length === 0) return frame
  const padding = options?.padding ?? 36
  const topExtra = options?.topExtra ?? 12
  const sizeMap = options?.sizeMap ?? AI_DEFAULT_NODE_SIZES

  const boxes = children.map((child) => getNodeBox(child, sizeMap))
  const minX = Math.min(...boxes.map((b) => b.x)) - padding
  const minY = Math.min(...boxes.map((b) => b.y)) - (padding + topExtra)
  const maxX = Math.max(...boxes.map((b) => b.x + b.width)) + padding
  const maxY = Math.max(...boxes.map((b) => b.y + b.height)) + padding

  const width = Math.max(200, Math.round(maxX - minX))
  const height = Math.max(140, Math.round(maxY - minY))
  const existingStyle =
    frame.style && typeof frame.style === 'object' && !Array.isArray(frame.style)
      ? (frame.style as Record<string, unknown>)
      : undefined

  return {
    ...frame,
    position: { x: Math.round(minX), y: Math.round(minY) },
    width,
    height,
    style: { ...existingStyle, width, height },
  }
}

export function boxesOverlap(a: NodeBox, b: NodeBox, margin = 24): boolean {
  return !(
    a.x + a.width + margin <= b.x ||
    b.x + b.width + margin <= a.x ||
    a.y + a.height + margin <= b.y ||
    b.y + b.height + margin <= a.y
  )
}

/** Finds a collision-free position near `(preferredX, preferredY)` using ring probing. */
export function findOpenPositionNear(
  existingNodes: readonly GraphNodeLike[],
  width: number,
  height: number,
  preferredX: number,
  preferredY: number,
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): { x: number; y: number } {
  const obstacles = existingNodes
    .filter((n) => readShape(n) !== 'frame')
    .map((n) => getNodeBox(n, sizeMap))

  const candidate: NodeBox = { x: preferredX, y: preferredY, width, height }
  if (!obstacles.some((o) => boxesOverlap(candidate, o))) {
    return { x: preferredX, y: preferredY }
  }

  const stepX = 260
  const stepY = 160
  const axisOffsets = (ring: number): number[] => {
    const offsets = [0]
    for (let k = 1; k <= ring; k++) offsets.push(k, -k)
    return offsets
  }

  for (let ring = 1; ring <= 6; ring++) {
    for (const dy of axisOffsets(ring)) {
      for (const dx of axisOffsets(ring)) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
        const test: NodeBox = {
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

/** Shifts overlapping architecture nodes apart without disturbing frames, notes, or ink. */
export function deoverlapArchitectureNodes<T extends GraphNodeLike>(
  nodes: readonly T[],
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): T[] {
  const placed: GraphNodeLike[] = []
  return nodes.map((node) => {
    const shape = readShape(node)
    if (shape === 'frame' || shape === 'freehand' || shape === 'text') {
      placed.push(node)
      return node
    }
    const box = getNodeBox(node, sizeMap)
    const open = findOpenPositionNear(placed, box.width, box.height, box.x, box.y, sizeMap)
    const nextNode = open.x === box.x && open.y === box.y ? node : { ...node, position: open }
    placed.push(nextNode)
    return nextNode
  })
}

function reorderTier<T extends GraphNodeLike>(
  tier: T[],
  targetIds: Set<string>,
  action: LayerOrderAction
): T[] {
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

/**
 * Reorders nodes deterministically by assigning normalized `zIndex` values.
 * Frames stay in a negative background tier so foreground nodes stay visible above frames.
 */
export function reorderNodesTiered<T extends GraphNodeLike>(
  nodes: readonly T[],
  targetIds: Set<string>,
  action: LayerOrderAction
): T[] {
  if (targetIds.size === 0 || nodes.length === 0) return [...nodes]

  const indexed = nodes.map((node, index) => ({
    node,
    index,
    z: getNodeZIndex(node),
  }))

  const frames = reorderTier(
    indexed
      .filter((e) => readShape(e.node) === 'frame')
      .sort((a, b) => a.z - b.z || a.index - b.index)
      .map((e) => e.node),
    targetIds,
    action
  )
  const foreground = reorderTier(
    indexed
      .filter((e) => readShape(e.node) !== 'frame')
      .sort((a, b) => a.z - b.z || a.index - b.index)
      .map((e) => e.node),
    targetIds,
    action
  )

  const zMap = new Map<string, number>()
  const frameBase = -10 - frames.length
  frames.forEach((n, idx) => zMap.set(n.id, frameBase + idx))
  foreground.forEach((n, idx) => zMap.set(n.id, idx))

  return [...frames, ...foreground].map((node) => {
    const nextZ = zMap.get(node.id) ?? 0
    if (
      node.style &&
      typeof node.style === 'object' &&
      !Array.isArray(node.style) &&
      'zIndex' in node.style
    ) {
      const { zIndex: _ignored, ...restStyle } = node.style as Record<string, unknown>
      return { ...node, zIndex: nextZ, style: restStyle }
    }
    return { ...node, zIndex: nextZ }
  })
}

/** Aligns unlocked target nodes along the requested bounding-box edge or center axis. */
export function alignNodes<T extends GraphNodeLike>(
  nodes: readonly T[],
  targetIds: Set<string>,
  alignment: AlignmentKind,
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): T[] {
  const targets = nodes.filter((n) => targetIds.has(n.id) && !n.data?.locked)
  if (targets.length < 2) return [...nodes]

  const boxes = targets.map((n) => ({ id: n.id, ...getNodeBox(n, sizeMap) }))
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

/** Distributes 3+ unlocked target nodes evenly across the chosen axis. */
export function distributeNodes<T extends GraphNodeLike>(
  nodes: readonly T[],
  targetIds: Set<string>,
  axis: DistributeAxis,
  sizeMap: NodeSizeMap = AI_DEFAULT_NODE_SIZES
): T[] {
  const targets = nodes.filter((n) => targetIds.has(n.id) && !n.data?.locked)
  if (targets.length < 3) return [...nodes]

  const items = targets.map((n) => ({ node: n, box: getNodeBox(n, sizeMap) }))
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

export interface LayeredLayoutOptions {
  direction?: 'TB' | 'LR'
  subsetIds?: Set<string>
  colGap?: number
  rowGap?: number
  anchorMode?: 'origin-or-subset' | 'candidates'
  sizeMap?: NodeSizeMap
  refitFrames?: boolean
  frameFitOptions?: FitFrameOptions
}

/**
 * Kahn-style layered topological layout: settles cycles safely in a trailing layer,
 * preserves static nodes (`frame`, `text`, `freehand`, `locked`), re-fits enclosing
 * frames around their children, and refreshes edge handles between laid-out nodes.
 */
export function computeLayeredLayout<TNode extends GraphNodeLike, TEdge extends GraphEdgeLike>(
  nodes: readonly TNode[],
  edges: readonly TEdge[],
  options?: LayeredLayoutOptions
): { nodes: TNode[]; edges: TEdge[] } {
  if (nodes.length === 0) return { nodes: [...nodes], edges: [...edges] }

  const direction = options?.direction ?? 'TB'
  const subsetIds = options?.subsetIds
  const colGap = options?.colGap ?? 110
  const rowGap = options?.rowGap ?? 80
  const sizeMap = options?.sizeMap ?? AI_DEFAULT_NODE_SIZES
  const anchorMode = options?.anchorMode ?? 'origin-or-subset'
  const refitFrames = options?.refitFrames ?? true

  const frameEnclosedMap = new Map<string, Set<string>>()
  if (refitFrames) {
    for (const n of nodes) {
      if (readShape(n) === 'frame' && !n.data?.locked) {
        const enclosed = findEnclosedChildIds(n, nodes, sizeMap)
        if (enclosed.length > 0) {
          frameEnclosedMap.set(n.id, new Set(enclosed))
        }
      }
    }
  }

  const candidates = nodes.filter((n) => {
    if (isLayoutStaticNode(n)) return false
    if (subsetIds && subsetIds.size > 0 && !subsetIds.has(n.id)) return false
    return true
  })

  if (candidates.length === 0) return { nodes: [...nodes], edges: [...edges] }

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
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1)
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
    const currLvl = level.get(curr) ?? 0
    for (const next of adj.get(curr) ?? []) {
      const nextLvl = level.get(next)
      if (nextLvl === undefined || nextLvl < currLvl + 1) {
        level.set(next, currLvl + 1)
      }
      const remaining = (inDegree.get(next) ?? 1) - 1
      inDegree.set(next, remaining)
      if (remaining === 0) queue.push(next)
    }
  }

  const layers = new Map<number, TNode[]>()
  let maxLevel = -1
  for (const n of candidates) {
    if (!settled.has(n.id)) continue
    const lvl = level.get(n.id) ?? 0
    if (lvl > maxLevel) maxLevel = lvl
    const bucket = layers.get(lvl) ?? []
    bucket.push(n)
    layers.set(lvl, bucket)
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
  const useCandidateAnchor = anchorMode === 'candidates' || isSubsetLayout
  const anchorX = useCandidateAnchor
    ? Math.min(...candidates.map((n) => clampCoordinate(n.position?.x, 100)))
    : 100
  const anchorY = useCandidateAnchor
    ? Math.min(...candidates.map((n) => clampCoordinate(n.position?.y, 100)))
    : 100

  const layerSpan = sortedLevels.map((lvl) => {
    const row = [...layers.get(lvl)!].sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0))
    const maxW = Math.max(sizeMap.default.width, ...row.map((n) => getNodeBox(n, sizeMap).width))
    const maxH = Math.max(sizeMap.default.height, ...row.map((n) => getNodeBox(n, sizeMap).height))
    const totalH =
      row.reduce((acc, n) => acc + Math.max(sizeMap.default.height, getNodeBox(n, sizeMap).height), 0) +
      Math.max(0, row.length - 1) * rowGap
    const totalW =
      row.reduce((acc, n) => acc + Math.max(sizeMap.default.width, getNodeBox(n, sizeMap).width), 0) +
      Math.max(0, row.length - 1) * colGap
    return { lvl, row, maxW, maxH, totalH, totalW }
  })

  const maxCrossSpan = Math.max(
    ...layerSpan.map((s) => (direction === 'LR' ? s.totalH : s.totalW)),
    0
  )

  const positioned = new Map<string, { x: number; y: number }>()
  let majorCursor = direction === 'LR' ? anchorX : anchorY
  for (const spec of layerSpan) {
    const crossStart =
      (direction === 'LR' ? anchorY : anchorX) +
      (maxCrossSpan - (direction === 'LR' ? spec.totalH : spec.totalW)) / 2
    let crossCursor = crossStart
    for (const n of spec.row) {
      const box = getNodeBox(n, sizeMap)
      if (direction === 'LR') {
        positioned.set(n.id, { x: Math.round(majorCursor), y: Math.round(crossCursor) })
        crossCursor += Math.max(sizeMap.default.height, box.height) + rowGap
      } else {
        positioned.set(n.id, { x: Math.round(crossCursor), y: Math.round(majorCursor) })
        crossCursor += Math.max(sizeMap.default.width, box.width) + colGap
      }
    }
    majorCursor += direction === 'LR' ? spec.maxW + colGap : spec.maxH + rowGap
  }

  let nextNodes: TNode[] = nodes.map((n) => {
    const nextPos = positioned.get(n.id)
    return nextPos ? { ...n, position: nextPos } : n
  })

  if (frameEnclosedMap.size > 0) {
    const fitOpts = options?.frameFitOptions ?? { sizeMap }
    nextNodes = nextNodes.map((n) => {
      const childSet = frameEnclosedMap.get(n.id)
      return childSet ? fitFrameAroundNodeIds(n, childSet, nextNodes, fitOpts) : n
    })
  }

  const nodeById = new Map(nextNodes.map((n) => [n.id, n]))
  const nextEdges: TEdge[] = edges.map((e) => {
    if (!candidateIds.has(e.source) || !candidateIds.has(e.target)) return e
    const src = nodeById.get(e.source)
    const tgt = nodeById.get(e.target)
    if (!src || !tgt) return e
    const handles = resolveOptimalHandles(src, tgt, sizeMap)
    return { ...e, ...handles }
  })

  return { nodes: nextNodes, edges: nextEdges }
}
