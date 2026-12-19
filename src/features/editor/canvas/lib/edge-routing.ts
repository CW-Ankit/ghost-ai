import { getBezierPath, Position } from '@xyflow/react'
import {
  getNodeBox,
  UI_DEFAULT_NODE_SIZES,
  type EdgeLineType,
  type GraphEdgeLike,
  type GraphNodeLike,
  type NodeBox,
  type NodeSizeMap,
} from '@/convex/lib/canvasGraph'

export type HandleSide = 'top' | 'right' | 'bottom' | 'left'

export interface Point {
  x: number
  y: number
}

export interface LabelBox {
  x: number
  y: number
  width: number
  height: number
}

export interface RoutedEdgeInput extends GraphEdgeLike {
  data?: {
    label?: string
    lineType?: EdgeLineType
  }
}

export interface EdgeRoutePlan {
  edgeId: string
  sourcePortOffset: number
  targetPortOffset: number
  pairIndex: number
  pairCount: number
  pairSign: 1 | -1
  bendOffset: number
  detourLane: number
  /** Shared graph-wide obstacle boxes; `sourceBox`/`targetBox` are skipped by identity during hit-testing. */
  obstacles: readonly NodeBox[]
  sourceBox: NodeBox | null
  targetBox: NodeBox | null
  /** Shared progressively-populated label array; only the first `occupiedLabelCount` entries apply to this edge. */
  occupiedLabels: readonly LabelBox[]
  occupiedLabelCount?: number
  resolvedGeometry?: RoutedEdgeGeometry
  resolvedSourceX?: number
  resolvedSourceY?: number
  resolvedTargetX?: number
  resolvedTargetY?: number
  resolvedSourcePosition?: Position
  resolvedTargetPosition?: Position
  resolvedLineType?: EdgeLineType
  resolvedLabel?: string
}

export interface LiveEdgeGeometryInput {
  id: string
  lineType: EdgeLineType
  label?: string
  sourceX: number
  sourceY: number
  sourcePosition: Position
  targetX: number
  targetY: number
  targetPosition: Position
}

export interface RoutedEdgeGeometry {
  path: string
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  labelX: number
  labelY: number
  points: readonly Point[]
  labelBox: LabelBox | null
}

const PORT_MARGIN = 14
const MAX_PORT_STEP = 14
const CHANNEL_GAP = 22
const OBSTACLE_PADDING = 20
const EXIT_STUB = 22
const DEFAULT_CORNER_RADIUS = 12
const PARALLEL_BEZIER_GAP = 32
const PARALLEL_STRAIGHT_GAP = 16

function readShape(node: Pick<GraphNodeLike, 'data'>): string {
  return typeof node.data?.shape === 'string' && node.data.shape ? node.data.shape : 'rectangle'
}

export function isObstacleShape(shape: string): boolean {
  return shape !== 'frame' && shape !== 'text' && shape !== 'freehand'
}

export function positionToSide(pos: Position): HandleSide {
  if (pos === Position.Top) return 'top'
  if (pos === Position.Right) return 'right'
  if (pos === Position.Bottom) return 'bottom'
  return 'left'
}

export function sideToPosition(side: HandleSide): Position {
  if (side === 'top') return Position.Top
  if (side === 'right') return Position.Right
  if (side === 'bottom') return Position.Bottom
  return Position.Left
}

export function parseHandleSide(
  handleId: string | null | undefined,
  fallback: HandleSide
): HandleSide {
  if (!handleId) return fallback
  const lower = handleId.toLowerCase()
  if (lower.startsWith('top')) return 'top'
  if (lower.startsWith('right')) return 'right'
  if (lower.startsWith('bottom')) return 'bottom'
  if (lower.startsWith('left')) return 'left'
  return fallback
}

function inferSidesFromBoxes(
  sourceBox: NodeBox,
  targetBox: NodeBox,
  sourceHandle?: string | null,
  targetHandle?: string | null
): { sourceSide: HandleSide; targetSide: HandleSide } {
  const sCx = sourceBox.x + sourceBox.width / 2
  const sCy = sourceBox.y + sourceBox.height / 2
  const tCx = targetBox.x + targetBox.width / 2
  const tCy = targetBox.y + targetBox.height / 2
  const dx = tCx - sCx
  const dy = tCy - sCy

  const defaultSource: HandleSide =
    Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'bottom' : 'top'
  const defaultTarget: HandleSide =
    Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : dy >= 0 ? 'top' : 'bottom'

  return {
    sourceSide: parseHandleSide(sourceHandle, defaultSource),
    targetSide: parseHandleSide(targetHandle, defaultTarget),
  }
}

function getBoxAnchor(box: NodeBox, side: HandleSide): Point {
  if (side === 'top') return { x: box.x + box.width / 2, y: box.y }
  if (side === 'right') return { x: box.x + box.width, y: box.y + box.height / 2 }
  if (side === 'bottom') return { x: box.x + box.width / 2, y: box.y + box.height }
  return { x: box.x, y: box.y + box.height / 2 }
}

function getUsableFaceSpan(shape: string, box: NodeBox, side: HandleSide): number {
  const isVerticalFace = side === 'left' || side === 'right'
  const sideLen = isVerticalFace ? box.height : box.width
  if (shape === 'diamond' || shape === 'circle' || shape === 'text' || shape === 'freehand') {
    return 0
  }
  if (shape === 'hexagon') {
    if (isVerticalFace) return 0
    return Math.max(0, sideLen * 0.55 - 18)
  }
  if (shape === 'cylinder') {
    return isVerticalFace ? Math.max(0, sideLen - 32) : Math.max(0, sideLen - 54)
  }
  return Math.max(0, sideLen - PORT_MARGIN * 2)
}

function isHorizontalSide(side: HandleSide): boolean {
  return side === 'left' || side === 'right'
}

function getOutwardNormal(pos: Position): Point {
  if (pos === Position.Right) return { x: 1, y: 0 }
  if (pos === Position.Left) return { x: -1, y: 0 }
  if (pos === Position.Bottom) return { x: 0, y: 1 }
  return { x: 0, y: -1 }
}

interface PortEndpointRef {
  edgeId: string
  isSource: boolean
  otherCenter: Point
  selfCenter: Point
}

function computePortOffsets(
  edges: readonly RoutedEdgeInput[],
  nodeById: Map<string, GraphNodeLike>,
  boxById: Map<string, NodeBox>
): { sourceOffsets: Map<string, number>; targetOffsets: Map<string, number> } {
  const groups = new Map<string, { nodeId: string; side: HandleSide; items: PortEndpointRef[] }>()

  for (const edge of edges) {
    const sBox = boxById.get(edge.source)
    const tBox = boxById.get(edge.target)
    if (!sBox || !tBox) continue

    const { sourceSide, targetSide } = inferSidesFromBoxes(
      sBox,
      tBox,
      edge.sourceHandle,
      edge.targetHandle
    )
    const sCenter = { x: sBox.x + sBox.width / 2, y: sBox.y + sBox.height / 2 }
    const tCenter = { x: tBox.x + tBox.width / 2, y: tBox.y + tBox.height / 2 }

    const sKey = `${edge.source}::${sourceSide}`
    const sGroup = groups.get(sKey) ?? { nodeId: edge.source, side: sourceSide, items: [] }
    sGroup.items.push({
      edgeId: edge.id,
      isSource: true,
      otherCenter: tCenter,
      selfCenter: sCenter,
    })
    groups.set(sKey, sGroup)

    const tKey = `${edge.target}::${targetSide}`
    const tGroup = groups.get(tKey) ?? { nodeId: edge.target, side: targetSide, items: [] }
    tGroup.items.push({
      edgeId: edge.id,
      isSource: false,
      otherCenter: sCenter,
      selfCenter: tCenter,
    })
    groups.set(tKey, tGroup)
  }

  const sourceOffsets = new Map<string, number>()
  const targetOffsets = new Map<string, number>()

  for (const group of groups.values()) {
    const node = nodeById.get(group.nodeId)
    const box = boxById.get(group.nodeId)
    if (!node || !box || group.items.length <= 1) continue

    const usableSpan = getUsableFaceSpan(readShape(node), box, group.side)
    if (usableSpan < 6) continue

    const verticalFace = isHorizontalSide(group.side)
    const sorted = [...group.items].sort((a, b) => {
      const aPrimary = verticalFace ? a.otherCenter.y : a.otherCenter.x
      const bPrimary = verticalFace ? b.otherCenter.y : b.otherCenter.x
      if (Math.abs(aPrimary - bPrimary) > 1) return aPrimary - bPrimary

      // Break ties symmetrically by distance along primary axis so edges peel outward cleanly
      const aDepth = verticalFace
        ? Math.abs(a.otherCenter.x - a.selfCenter.x)
        : Math.abs(a.otherCenter.y - a.selfCenter.y)
      const bDepth = verticalFace
        ? Math.abs(b.otherCenter.x - b.selfCenter.x)
        : Math.abs(b.otherCenter.y - b.selfCenter.y)
      if (aDepth !== bDepth) return aDepth - bDepth

      return a.edgeId.localeCompare(b.edgeId)
    })

    const count = sorted.length
    const step = Math.min(MAX_PORT_STEP, usableSpan / (count - 1))
    for (let i = 0; i < count; i++) {
      const offset = Math.round((i - (count - 1) / 2) * step)
      const item = sorted[i]
      if (item.isSource) sourceOffsets.set(item.edgeId, offset)
      else targetOffsets.set(item.edgeId, offset)
    }
  }

  return { sourceOffsets, targetOffsets }
}

interface PairMeta {
  pairIndex: number
  pairCount: number
  pairSign: 1 | -1
}

function computePairLanes(edges: readonly RoutedEdgeInput[]): Map<string, PairMeta> {
  const byPair = new Map<string, RoutedEdgeInput[]>()
  for (const edge of edges) {
    const a = edge.source <= edge.target ? edge.source : edge.target
    const b = edge.source <= edge.target ? edge.target : edge.source
    const key = `${a}::${b}`
    const bucket = byPair.get(key) ?? []
    bucket.push(edge)
    byPair.set(key, bucket)
  }

  const result = new Map<string, PairMeta>()
  for (const bucket of byPair.values()) {
    const sorted = [...bucket].sort((x, y) => x.id.localeCompare(y.id))
    const count = sorted.length
    for (let i = 0; i < count; i++) {
      const edge = sorted[i]
      result.set(edge.id, {
        pairIndex: i,
        pairCount: count,
        pairSign: edge.source <= edge.target ? 1 : -1,
      })
    }
  }

  return result
}

interface ChannelCandidate {
  edgeId: string
  axis: 'vertical-bridge' | 'horizontal-bridge' | 'loop'
  naturalCoord: number
  spanMin: number
  spanMax: number
  sortOrder: number
  minGap: number
}

function spansOverlap(aMin: number, aMax: number, bMin: number, bMax: number, pad = 14): boolean {
  return Math.min(aMax, bMax) + pad >= Math.max(aMin, bMin)
}

function computeChannelOffsets(
  edges: readonly RoutedEdgeInput[],
  boxById: Map<string, NodeBox>,
  sourceOffsets: Map<string, number>,
  targetOffsets: Map<string, number>
): { bendOffsets: Map<string, number>; detourLanes: Map<string, number> } {
  const candidates: ChannelCandidate[] = []
  const loopCandidates: ChannelCandidate[] = []

  for (const edge of edges) {
    const lineType: EdgeLineType = edge.data?.lineType ?? 'smooth'
    if (lineType === 'bezier' || lineType === 'straight') continue

    const sBox = boxById.get(edge.source)
    const tBox = boxById.get(edge.target)
    if (!sBox || !tBox) continue

    const { sourceSide, targetSide } = inferSidesFromBoxes(
      sBox,
      tBox,
      edge.sourceHandle,
      edge.targetHandle
    )
    const sRaw = getBoxAnchor(sBox, sourceSide)
    const tRaw = getBoxAnchor(tBox, targetSide)
    const sOff = sourceOffsets.get(edge.id) ?? 0
    const tOff = targetOffsets.get(edge.id) ?? 0
    const sx = sRaw.x + (isHorizontalSide(sourceSide) ? 0 : sOff)
    const sy = sRaw.y + (isHorizontalSide(sourceSide) ? sOff : 0)
    const tx = tRaw.x + (isHorizontalSide(targetSide) ? 0 : tOff)
    const ty = tRaw.y + (isHorizontalSide(targetSide) ? tOff : 0)

    const sHoriz = isHorizontalSide(sourceSide)
    const tHoriz = isHorizontalSide(targetSide)

    if (sHoriz && tHoriz && sourceSide !== targetSide) {
      const forward =
        (sourceSide === 'right' && tx >= sx + EXIT_STUB * 2) ||
        (sourceSide === 'left' && sx >= tx + EXIT_STUB * 2)
      if (forward && Math.abs(sy - ty) >= 2) {
        candidates.push({
          edgeId: edge.id,
          axis: 'vertical-bridge',
          naturalCoord: (sx + tx) / 2,
          spanMin: Math.min(sy, ty),
          spanMax: Math.max(sy, ty),
          sortOrder: sy + ty + (ty - sy) * 0.15,
          minGap: Math.abs(tx - sx),
        })
      } else if (!forward) {
        loopCandidates.push({
          edgeId: edge.id,
          axis: 'loop',
          naturalCoord: Math.min(sBox.y, tBox.y),
          spanMin: Math.min(sx, tx),
          spanMax: Math.max(sx, tx),
          sortOrder: Math.abs(tx - sx),
          minGap: Math.abs(tx - sx),
        })
      }
    } else if (!sHoriz && !tHoriz && sourceSide !== targetSide) {
      const forward =
        (sourceSide === 'bottom' && ty >= sy + EXIT_STUB * 2) ||
        (sourceSide === 'top' && sy >= ty + EXIT_STUB * 2)
      if (forward && Math.abs(sx - tx) >= 2) {
        candidates.push({
          edgeId: edge.id,
          axis: 'horizontal-bridge',
          naturalCoord: (sy + ty) / 2,
          spanMin: Math.min(sx, tx),
          spanMax: Math.max(sx, tx),
          sortOrder: sx + tx + (tx - sx) * 0.15,
          minGap: Math.abs(ty - sy),
        })
      } else if (!forward) {
        loopCandidates.push({
          edgeId: edge.id,
          axis: 'loop',
          naturalCoord: Math.min(sBox.x, tBox.x),
          spanMin: Math.min(sy, ty),
          spanMax: Math.max(sy, ty),
          sortOrder: Math.abs(ty - sy),
          minGap: Math.abs(ty - sy),
        })
      }
    }
  }

  const bendOffsets = new Map<string, number>()

  for (const axis of ['vertical-bridge', 'horizontal-bridge'] as const) {
    const pool = candidates
      .filter((c) => c.axis === axis)
      .sort((a, b) => a.naturalCoord - b.naturalCoord)

    if (pool.length <= 1) continue

    // Disjoint-set (Union-Find) over the sorted sliding window (|ΔnaturalCoord| < 36)
    // replaces the O(E³) fixpoint loop with near-linear clustering.
    const parent = new Int32Array(pool.length)
    for (let i = 0; i < pool.length; i++) parent[i] = i
    const find = (x: number): number => {
      let root = x
      while (parent[root] !== root) root = parent[root]
      let curr = x
      while (parent[curr] !== root) {
        const next = parent[curr]
        parent[curr] = root
        curr = next
      }
      return root
    }
    const union = (a: number, b: number) => {
      const ra = find(a)
      const rb = find(b)
      if (ra !== rb) parent[rb] = ra
    }

    for (let i = 0; i < pool.length; i++) {
      const curr = pool[i]
      for (let j = i - 1; j >= 0 && curr.naturalCoord - pool[j].naturalCoord < 36; j--) {
        const prev = pool[j]
        if (spansOverlap(curr.spanMin, curr.spanMax, prev.spanMin, prev.spanMax)) {
          union(i, j)
        }
      }
    }

    const clusters = new Map<number, ChannelCandidate[]>()
    for (let i = 0; i < pool.length; i++) {
      const root = find(i)
      let group = clusters.get(root)
      if (!group) {
        group = []
        clusters.set(root, group)
      }
      group.push(pool[i])
    }

    for (const cluster of clusters.values()) {
      if (cluster.length <= 1) continue

      cluster.sort((a, b) => a.sortOrder - b.sortOrder || a.edgeId.localeCompare(b.edgeId))
      const count = cluster.length
      let minSpan = Infinity
      for (const c of cluster) {
        if (c.minGap < minSpan) minSpan = c.minGap
      }
      const safeCap = Math.max(0, minSpan - 32)
      const step = Math.min(CHANNEL_GAP, safeCap / Math.max(1, count - 1) || CHANNEL_GAP)
      for (let rank = 0; rank < count; rank++) {
        const offset = Math.round((rank - (count - 1) / 2) * step)
        bendOffsets.set(cluster[rank].edgeId, offset)
      }
    }
  }

  const detourLanes = new Map<string, number>()
  const sortedLoops = [...loopCandidates].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.edgeId.localeCompare(b.edgeId)
  )
  for (let i = 0; i < sortedLoops.length; i++) {
    let overlappingCount = 0
    for (let j = 0; j < i; j++) {
      if (
        spansOverlap(
          sortedLoops[i].spanMin,
          sortedLoops[i].spanMax,
          sortedLoops[j].spanMin,
          sortedLoops[j].spanMax,
          24
        )
      ) {
        overlappingCount++
      }
    }
    detourLanes.set(sortedLoops[i].edgeId, overlappingCount)
  }

  return { bendOffsets, detourLanes }
}

function segmentHitsBox(p1: Point, p2: Point, box: NodeBox, padding = 14): boolean {
  const minX = Math.min(p1.x, p2.x)
  const maxX = Math.max(p1.x, p2.x)
  const minY = Math.min(p1.y, p2.y)
  const maxY = Math.max(p1.y, p2.y)

  const bLeft = box.x - padding
  const bRight = box.x + box.width + padding
  const bTop = box.y - padding
  const bBottom = box.y + box.height + padding

  return maxX > bLeft && minX < bRight && maxY > bTop && minY < bBottom
}

function pathHitsObstacles(
  points: readonly Point[],
  obstacles: readonly NodeBox[],
  sourceBox?: NodeBox | null,
  targetBox?: NodeBox | null
): boolean {
  if (obstacles.length === 0) return false
  for (let i = 0; i < points.length - 1; i++) {
    for (const box of obstacles) {
      if (box === sourceBox || box === targetBox) continue
      if (segmentHitsBox(points[i], points[i + 1], box, 12)) {
        return true
      }
    }
  }
  return false
}

function computeManhattanLength(points: readonly Point[]): number {
  let len = 0
  for (let i = 0; i < points.length - 1; i++) {
    len += Math.abs(points[i + 1].x - points[i].x) + Math.abs(points[i + 1].y - points[i].y)
  }
  return len
}

export function simplifyOrthogonalPoints(raw: readonly Point[]): Point[] {
  if (raw.length <= 2) return raw.map((p) => ({ x: p.x, y: p.y }))
  const deduped: Point[] = []
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1]
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.75) {
      deduped.push({ x: pt.x, y: pt.y })
    }
  }

  if (deduped.length <= 2) return deduped

  const cleaned: Point[] = [deduped[0]]
  for (let i = 1; i < deduped.length - 1; i++) {
    const a = cleaned[cleaned.length - 1]
    const b = deduped[i]
    const c = deduped[i + 1]
    const sameX = Math.abs(a.x - b.x) < 0.75 && Math.abs(b.x - c.x) < 0.75
    const sameY = Math.abs(a.y - b.y) < 0.75 && Math.abs(b.y - c.y) < 0.75
    if (sameX || sameY) continue
    cleaned.push(b)
  }
  cleaned.push(deduped[deduped.length - 1])
  return cleaned
}

export function buildRoundedOrthogonalSvgPath(
  points: readonly Point[],
  cornerRadius = DEFAULT_CORNER_RADIUS
): string {
  const pts = simplifyOrthogonalPoints(points)
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  if (pts.length === 2 || cornerRadius <= 0) {
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  }

  const commands: string[] = [`M ${pts[0].x} ${pts[0].y}`]
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1]
    const curr = pts[i]
    const next = pts[i + 1]

    const inDx = curr.x - prev.x
    const inDy = curr.y - prev.y
    const inLen = Math.hypot(inDx, inDy)
    const outDx = next.x - curr.x
    const outDy = next.y - curr.y
    const outLen = Math.hypot(outDx, outDy)

    const radius = Math.min(cornerRadius, inLen * 0.45, outLen * 0.45)
    if (radius < 1) {
      commands.push(`L ${curr.x} ${curr.y}`)
      continue
    }

    const startX = curr.x - (inDx / inLen) * radius
    const startY = curr.y - (inDy / inLen) * radius
    const endX = curr.x + (outDx / outLen) * radius
    const endY = curr.y + (outDy / outLen) * radius

    commands.push(`L ${startX} ${startY}`)
    commands.push(`Q ${curr.x} ${curr.y} ${endX} ${endY}`)
  }

  const last = pts[pts.length - 1]
  commands.push(`L ${last.x} ${last.y}`)
  return commands.join(' ')
}

function clampBetween(val: number, a: number, b: number, margin = 4): number {
  const low = Math.min(a, b) + margin
  const high = Math.max(a, b) - margin
  if (low >= high) return (a + b) / 2
  return Math.max(low, Math.min(high, val))
}

function buildObstacleBypassY(
  anchorA: Point,
  anchorE: Point,
  obstacles: readonly NodeBox[],
  sourceBox: NodeBox | null,
  targetBox: NodeBox | null,
  laneSpread: number
): number {
  const minX = Math.min(anchorA.x, anchorE.x) - 10
  const maxX = Math.max(anchorA.x, anchorE.x) + 10
  const minY = Math.min(anchorA.y, anchorE.y)
  const maxY = Math.max(anchorA.y, anchorE.y)

  const relevantBoxes = obstacles.filter(
    (b) =>
      b !== sourceBox &&
      b !== targetBox &&
      b.x + b.width >= minX &&
      b.x <= maxX &&
      b.y + b.height >= minY - 40 &&
      b.y <= maxY + 40
  )
  const allBounds = [
    ...relevantBoxes,
    ...(sourceBox ? [sourceBox] : []),
    ...(targetBox ? [targetBox] : []),
  ]

  const topCandidate =
    (allBounds.length > 0 ? Math.min(...allBounds.map((b) => b.y)) : minY) -
    OBSTACLE_PADDING -
    laneSpread
  const bottomCandidate =
    (allBounds.length > 0 ? Math.max(...allBounds.map((b) => b.y + b.height)) : maxY) +
    OBSTACLE_PADDING +
    laneSpread

  const topCost = Math.abs(anchorA.y - topCandidate) + Math.abs(anchorE.y - topCandidate)
  const bottomCost = Math.abs(anchorA.y - bottomCandidate) + Math.abs(anchorE.y - bottomCandidate)
  return topCost <= bottomCost ? topCandidate : bottomCandidate
}

function buildObstacleBypassX(
  anchorA: Point,
  anchorE: Point,
  obstacles: readonly NodeBox[],
  sourceBox: NodeBox | null,
  targetBox: NodeBox | null,
  laneSpread: number
): number {
  const minY = Math.min(anchorA.y, anchorE.y) - 10
  const maxY = Math.max(anchorA.y, anchorE.y) + 10
  const minX = Math.min(anchorA.x, anchorE.x)
  const maxX = Math.max(anchorA.x, anchorE.x)

  const relevantBoxes = obstacles.filter(
    (b) =>
      b !== sourceBox &&
      b !== targetBox &&
      b.y + b.height >= minY &&
      b.y <= maxY &&
      b.x + b.width >= minX - 40 &&
      b.x <= maxX + 40
  )
  const allBounds = [
    ...relevantBoxes,
    ...(sourceBox ? [sourceBox] : []),
    ...(targetBox ? [targetBox] : []),
  ]

  const leftCandidate =
    (allBounds.length > 0 ? Math.min(...allBounds.map((b) => b.x)) : minX) -
    OBSTACLE_PADDING -
    laneSpread
  const rightCandidate =
    (allBounds.length > 0 ? Math.max(...allBounds.map((b) => b.x + b.width)) : maxX) +
    OBSTACLE_PADDING +
    laneSpread

  const leftCost = Math.abs(anchorA.x - leftCandidate) + Math.abs(anchorE.x - leftCandidate)
  const rightCost = Math.abs(anchorA.x - rightCandidate) + Math.abs(anchorE.x - rightCandidate)
  return leftCost <= rightCost ? leftCandidate : rightCandidate
}

function buildOrthogonalSpine(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position,
  targetX: number,
  targetY: number,
  targetPosition: Position,
  plan?: EdgeRoutePlan
): Point[] {
  const uS = getOutwardNormal(sourcePosition)
  const uT = getOutwardNormal(targetPosition)
  const sSide = positionToSide(sourcePosition)
  const tSide = positionToSide(targetPosition)
  const sHoriz = isHorizontalSide(sSide)
  const tHoriz = isHorizontalSide(tSide)

  const dist = Math.hypot(targetX - sourceX, targetY - sourceY)
  const stub = Math.min(EXIT_STUB, Math.max(8, dist * 0.28))
  const start: Point = { x: sourceX, y: sourceY }
  const end: Point = { x: targetX, y: targetY }
  const anchorA: Point = { x: sourceX + uS.x * stub, y: sourceY + uS.y * stub }
  const anchorE: Point = { x: targetX + uT.x * stub, y: targetY + uT.y * stub }

  const obstacles = plan?.obstacles ?? []
  const sourceBox = plan?.sourceBox ?? null
  const targetBox = plan?.targetBox ?? null
  const bendOffset = plan?.bendOffset ?? 0
  const detourSpread = (plan?.detourLane ?? 0) * CHANNEL_GAP
  const pairShift =
    plan && plan.pairCount > 1
      ? (plan.pairIndex - (plan.pairCount - 1) / 2) * plan.pairSign * 14
      : 0

  // 1. Opposite Horizontal Sides (Right->Left or Left->Right)
  if (sHoriz && tHoriz && uS.x === -uT.x) {
    const forwardGap = uS.x > 0 ? anchorE.x - anchorA.x : anchorA.x - anchorE.x
    if (forwardGap >= 0) {
      if (Math.abs(sourceY - targetY) < 2 && Math.abs(pairShift) < 1) {
        const direct = [start, end]
        if (!pathHitsObstacles(direct, obstacles, sourceBox, targetBox)) return direct
      }

      const rawMidX = (anchorA.x + anchorE.x) / 2 + bendOffset + pairShift
      const midX = Math.round(clampBetween(rawMidX, anchorA.x, anchorE.x, 4))
      const zPath = [start, { x: midX, y: sourceY }, { x: midX, y: targetY }, end]

      if (!pathHitsObstacles(zPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(zPath)

      // Try sliding midX inside gap to dodge localized vertical obstacle
      const sampleRatios = [0.25, 0.75, 0.15, 0.85]
      for (const ratio of sampleRatios) {
        const altX = Math.round(anchorA.x + (anchorE.x - anchorA.x) * ratio)
        const altPath = [start, { x: altX, y: sourceY }, { x: altX, y: targetY }, end]
        if (!pathHitsObstacles(altPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(altPath)
      }

      // 5-segment horizontal corridor bypass around blocking boxes
      const bypassY = buildObstacleBypassY(
        anchorA,
        anchorE,
        obstacles,
        plan?.sourceBox ?? null,
        plan?.targetBox ?? null,
        detourSpread
      )
      return simplifyOrthogonalPoints([
        start,
        anchorA,
        { x: anchorA.x, y: bypassY },
        { x: anchorE.x, y: bypassY },
        anchorE,
        end,
      ])
    }

    // Backward loop (Right->Left when target sits behind source)
    const bypassY = buildObstacleBypassY(
      anchorA,
      anchorE,
      obstacles,
      plan?.sourceBox ?? null,
      plan?.targetBox ?? null,
      detourSpread
    )
    return simplifyOrthogonalPoints([
      start,
      anchorA,
      { x: anchorA.x, y: bypassY },
      { x: anchorE.x, y: bypassY },
      anchorE,
      end,
    ])
  }

  // 2. Opposite Vertical Sides (Bottom->Top or Top->Bottom)
  if (!sHoriz && !tHoriz && uS.y === -uT.y) {
    const forwardGap = uS.y > 0 ? anchorE.y - anchorA.y : anchorA.y - anchorE.y
    if (forwardGap >= 0) {
      if (Math.abs(sourceX - targetX) < 2 && Math.abs(pairShift) < 1) {
        const direct = [start, end]
        if (!pathHitsObstacles(direct, obstacles, sourceBox, targetBox)) return direct
      }

      const rawMidY = (anchorA.y + anchorE.y) / 2 + bendOffset + pairShift
      const midY = Math.round(clampBetween(rawMidY, anchorA.y, anchorE.y, 4))
      const zPath = [start, { x: sourceX, y: midY }, { x: targetX, y: midY }, end]

      if (!pathHitsObstacles(zPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(zPath)

      for (const ratio of [0.25, 0.75, 0.15, 0.85]) {
        const altY = Math.round(anchorA.y + (anchorE.y - anchorA.y) * ratio)
        const altPath = [start, { x: sourceX, y: altY }, { x: targetX, y: altY }, end]
        if (!pathHitsObstacles(altPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(altPath)
      }

      const bypassX = buildObstacleBypassX(
        anchorA,
        anchorE,
        obstacles,
        plan?.sourceBox ?? null,
        plan?.targetBox ?? null,
        detourSpread
      )
      return simplifyOrthogonalPoints([
        start,
        anchorA,
        { x: bypassX, y: anchorA.y },
        { x: bypassX, y: anchorE.y },
        anchorE,
        end,
      ])
    }

    const bypassX = buildObstacleBypassX(
      anchorA,
      anchorE,
      obstacles,
      plan?.sourceBox ?? null,
      plan?.targetBox ?? null,
      detourSpread
    )
    return simplifyOrthogonalPoints([
      start,
      anchorA,
      { x: bypassX, y: anchorA.y },
      { x: bypassX, y: anchorE.y },
      anchorE,
      end,
    ])
  }

  // 3. Same Side U-Turn (Right->Right, Left->Left, Top->Top, Bottom->Bottom)
  if (sHoriz && tHoriz && uS.x === uT.x) {
    const railX =
      uS.x > 0
        ? Math.max(
            anchorA.x,
            anchorE.x,
            ...obstacles
              .filter(
                (b) =>
                  b !== sourceBox &&
                  b !== targetBox &&
                  b.y + b.height >= Math.min(sourceY, targetY) &&
                  b.y <= Math.max(sourceY, targetY)
              )
              .map((b) => b.x + b.width + OBSTACLE_PADDING)
          ) +
          detourSpread +
          Math.abs(pairShift)
        : Math.min(
            anchorA.x,
            anchorE.x,
            ...obstacles
              .filter(
                (b) =>
                  b !== sourceBox &&
                  b !== targetBox &&
                  b.y + b.height >= Math.min(sourceY, targetY) &&
                  b.y <= Math.max(sourceY, targetY)
              )
              .map((b) => b.x - OBSTACLE_PADDING)
          ) -
          detourSpread -
          Math.abs(pairShift)
    return simplifyOrthogonalPoints([start, { x: railX, y: sourceY }, { x: railX, y: targetY }, end])
  }

  if (!sHoriz && !tHoriz && uS.y === uT.y) {
    const railY =
      uS.y > 0
        ? Math.max(
            anchorA.y,
            anchorE.y,
            ...obstacles
              .filter(
                (b) =>
                  b !== sourceBox &&
                  b !== targetBox &&
                  b.x + b.width >= Math.min(sourceX, targetX) &&
                  b.x <= Math.max(sourceX, targetX)
              )
              .map((b) => b.y + b.height + OBSTACLE_PADDING)
          ) +
          detourSpread +
          Math.abs(pairShift)
        : Math.min(
            anchorA.y,
            anchorE.y,
            ...obstacles
              .filter(
                (b) =>
                  b !== sourceBox &&
                  b !== targetBox &&
                  b.x + b.width >= Math.min(sourceX, targetX) &&
                  b.x <= Math.max(sourceX, targetX)
              )
              .map((b) => b.y - OBSTACLE_PADDING)
          ) -
          detourSpread -
          Math.abs(pairShift)
    return simplifyOrthogonalPoints([start, { x: sourceX, y: railY }, { x: targetX, y: railY }, end])
  }

  // 4. Perpendicular Sides (e.g. Right->Top, Bottom->Left)
  if (sHoriz && !tHoriz) {
    const xClear = (targetX - sourceX) * uS.x >= stub * 0.75
    const yClear = (sourceY - targetY) * uT.y >= stub * 0.75
    if (xClear && yClear) {
      const lPath = [start, { x: targetX, y: sourceY }, end]
      if (!pathHitsObstacles(lPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(lPath)
    }

    if (xClear) {
      const midX = Math.round((anchorA.x + targetX) / 2)
      const zCorner = [start, { x: midX, y: sourceY }, { x: midX, y: anchorE.y }, anchorE, end]
      if (!pathHitsObstacles(zCorner, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(zCorner)
    }

    const candidates: Point[][] = [
      [start, anchorA, { x: anchorA.x, y: anchorE.y }, anchorE, end],
      [start, anchorA, { x: anchorA.x, y: anchorE.y }, { x: targetX, y: anchorE.y }, end],
    ]
    const valid = candidates.find((p) => !pathHitsObstacles(p, obstacles, sourceBox, targetBox))
    if (valid) return simplifyOrthogonalPoints(valid)

    const bypassY = buildObstacleBypassY(
      anchorA,
      anchorE,
      obstacles,
      plan?.sourceBox ?? null,
      plan?.targetBox ?? null,
      detourSpread
    )
    return simplifyOrthogonalPoints([
      start,
      anchorA,
      { x: anchorA.x, y: bypassY },
      { x: targetX, y: bypassY },
      end,
    ])
  }

  // Vertical source -> Horizontal target
  const yClear = (targetY - sourceY) * uS.y >= stub * 0.75
  const xClear = (sourceX - targetX) * uT.x >= stub * 0.75
  if (xClear && yClear) {
    const lPath = [start, { x: sourceX, y: targetY }, end]
    if (!pathHitsObstacles(lPath, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(lPath)
  }

  if (yClear) {
    const midY = Math.round((anchorA.y + targetY) / 2)
    const zCorner = [start, { x: sourceX, y: midY }, { x: anchorE.x, y: midY }, anchorE, end]
    if (!pathHitsObstacles(zCorner, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(zCorner)
  }

  const bypassX = buildObstacleBypassX(
    anchorA,
    anchorE,
    obstacles,
    plan?.sourceBox ?? null,
    plan?.targetBox ?? null,
    detourSpread
  )
  const fallbackA = [start, anchorA, { x: anchorE.x, y: anchorA.y }, anchorE, end]
  if (!pathHitsObstacles(fallbackA, obstacles, sourceBox, targetBox)) return simplifyOrthogonalPoints(fallbackA)

  const optionBypass = [
    start,
    anchorA,
    { x: bypassX, y: anchorA.y },
    { x: bypassX, y: targetY },
    end,
  ]
  const optionDirect = simplifyOrthogonalPoints(fallbackA)
  return computeManhattanLength(optionBypass) < computeManhattanLength(optionDirect) * 1.6
    ? simplifyOrthogonalPoints(optionBypass)
    : optionDirect
}

function boxesIntersect(a: LabelBox, b: LabelBox, pad = 6): boolean {
  return !(
    a.x + a.width + pad <= b.x ||
    b.x + b.width + pad <= a.x ||
    a.y + a.height + pad <= b.y ||
    b.y + b.height + pad <= a.y
  )
}

function estimateLabelSize(label?: string): { width: number; height: number } {
  const len = label?.trim().length ?? 0
  if (len === 0) return { width: 64, height: 22 }
  return {
    width: Math.max(48, Math.min(180, Math.round(len * 6.5 + 18))),
    height: 22,
  }
}

function pickBestOrthogonalLabelPosition(
  points: readonly Point[],
  label: string | undefined,
  plan?: EdgeRoutePlan,
  extraOccupiedLabels?: readonly LabelBox[]
): { x: number; y: number; box: LabelBox | null } {
  const pts = simplifyOrthogonalPoints(points)
  if (pts.length < 2) return { x: 0, y: 0, box: null }

  const segments: Array<{ a: Point; b: Point; len: number; isHoriz: boolean }> = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    segments.push({
      a,
      b,
      len,
      isHoriz: Math.abs(b.y - a.y) <= Math.abs(b.x - a.x),
    })
  }

  const hasText = Boolean(label?.trim())
  const size = estimateLabelSize(label)
  const avoidBoxes: readonly NodeBox[] = plan?.obstacles ?? []
  const occupiedSource = plan?.occupiedLabels ?? []
  const occupiedCount = plan?.occupiedLabelCount ?? occupiedSource.length
  const labelBoxes: readonly LabelBox[] =
    extraOccupiedLabels && extraOccupiedLabels.length > 0
      ? [...occupiedSource.slice(0, occupiedCount), ...extraOccupiedLabels]
      : occupiedCount === occupiedSource.length
        ? occupiedSource
        : occupiedSource.slice(0, occupiedCount)

  let bestX = (pts[0].x + pts[pts.length - 1].x) / 2
  let bestY = (pts[0].y + pts[pts.length - 1].y) / 2
  let bestScore = -Infinity

  const tSamples = hasText ? [0.5, 0.36, 0.64, 0.25, 0.75] : [0.5]

  for (const seg of segments) {
    if (seg.len < 8 && segments.length > 1) continue
    const lengthScore = Math.min(220, seg.len) * 0.45
    const orientBonus = seg.isHoriz ? 28 : 0

    for (const t of tSamples) {
      const cx = seg.a.x + (seg.b.x - seg.a.x) * t
      const cy = seg.a.y + (seg.b.y - seg.a.y) * t
      const candidateBox: LabelBox = {
        x: cx - size.width / 2,
        y: cy - size.height / 2,
        width: size.width,
        height: size.height,
      }

      let penalty = Math.abs(t - 0.5) * 40
      for (const nodeBox of avoidBoxes) {
        if (boxesIntersect(candidateBox, nodeBox, 10)) {
          penalty += 12000
        }
      }
      if (hasText) {
        for (const existingLabel of labelBoxes) {
          if (boxesIntersect(candidateBox, existingLabel, 6)) {
            penalty += 8000
          }
        }
      }

      const score = lengthScore + orientBonus - penalty
      if (score > bestScore) {
        bestScore = score
        bestX = cx
        bestY = cy
      }
    }
  }

  return {
    x: Math.round(bestX),
    y: Math.round(bestY),
    box: hasText
      ? {
          x: Math.round(bestX - size.width / 2),
          y: Math.round(bestY - size.height / 2),
          width: size.width,
          height: size.height,
        }
      : null,
  }
}

function buildOffsetBezierGeometry(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  sourcePosition: Position,
  targetPosition: Position,
  plan: EdgeRoutePlan | undefined,
  label: string | undefined
): RoutedEdgeGeometry {
  const pairCount = plan?.pairCount ?? 1
  if (pairCount <= 1) {
    const [path, labelX, labelY] = getBezierPath({
      sourceX: sx,
      sourceY: sy,
      sourcePosition,
      targetX: tx,
      targetY: ty,
      targetPosition,
    })
    const size = estimateLabelSize(label)
    return {
      path,
      sourceX: sx,
      sourceY: sy,
      targetX: tx,
      targetY: ty,
      labelX,
      labelY,
      points: [
        { x: sx, y: sy },
        { x: tx, y: ty },
      ],
      labelBox: label?.trim()
        ? {
            x: labelX - size.width / 2,
            y: labelY - size.height / 2,
            width: size.width,
            height: size.height,
          }
        : null,
    }
  }

  const dx = tx - sx
  const dy = ty - sy
  const len = Math.max(1, Math.hypot(dx, dy))
  const nx = (-dy / len) * (plan?.pairSign ?? 1)
  const ny = (dx / len) * (plan?.pairSign ?? 1)
  const lane = (plan?.pairIndex ?? 0) - (pairCount - 1) / 2
  const arcOffset = lane * PARALLEL_BEZIER_GAP

  const cx = (sx + tx) / 2 + nx * arcOffset * 1.6
  const cy = (sy + ty) / 2 + ny * arcOffset * 1.6
  // Evaluate quadratic Bezier midpoint at t = 0.5: 0.25*P0 + 0.5*C + 0.25*P2
  const labelX = Math.round(0.25 * sx + 0.5 * cx + 0.25 * tx)
  const labelY = Math.round(0.25 * sy + 0.5 * cy + 0.25 * ty)
  const size = estimateLabelSize(label)

  return {
    path: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`,
    sourceX: sx,
    sourceY: sy,
    targetX: tx,
    targetY: ty,
    labelX,
    labelY,
    points: [
      { x: sx, y: sy },
      { x: cx, y: cy },
      { x: tx, y: ty },
    ],
    labelBox: label?.trim()
      ? {
          x: labelX - size.width / 2,
          y: labelY - size.height / 2,
          width: size.width,
          height: size.height,
        }
      : null,
  }
}

function buildOffsetStraightGeometry(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  plan: EdgeRoutePlan | undefined,
  label: string | undefined,
  extraOccupiedLabels?: readonly LabelBox[]
): RoutedEdgeGeometry {
  const pairCount = plan?.pairCount ?? 1
  const dx = tx - sx
  const dy = ty - sy
  const len = Math.max(1, Math.hypot(dx, dy))
  const nx = (-dy / len) * (plan?.pairSign ?? 1)
  const ny = (dx / len) * (plan?.pairSign ?? 1)
  const lane = (plan?.pairIndex ?? 0) - (pairCount - 1) / 2
  const shift = pairCount > 1 ? lane * PARALLEL_STRAIGHT_GAP : 0

  const p0 = { x: Math.round((sx + nx * shift) * 10) / 10, y: Math.round((sy + ny * shift) * 10) / 10 }
  const p1 = { x: Math.round((tx + nx * shift) * 10) / 10, y: Math.round((ty + ny * shift) * 10) / 10 }

  const picked = pickBestOrthogonalLabelPosition([p0, p1], label, plan, extraOccupiedLabels)
  return {
    path: `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`,
    sourceX: p0.x,
    sourceY: p0.y,
    targetX: p1.x,
    targetY: p1.y,
    labelX: picked.x,
    labelY: picked.y,
    points: [p0, p1],
    labelBox: picked.box,
  }
}

export function resolveRoutedEdgeGeometry(
  params: LiveEdgeGeometryInput,
  plan?: EdgeRoutePlan,
  extraOccupiedLabels?: readonly LabelBox[]
): RoutedEdgeGeometry {
  const sSide = positionToSide(params.sourcePosition)
  const tSide = positionToSide(params.targetPosition)
  const sOff = plan?.sourcePortOffset ?? 0
  const tOff = plan?.targetPortOffset ?? 0

  const sx = params.sourceX + (isHorizontalSide(sSide) ? 0 : sOff)
  const sy = params.sourceY + (isHorizontalSide(sSide) ? sOff : 0)
  const tx = params.targetX + (isHorizontalSide(tSide) ? 0 : tOff)
  const ty = params.targetY + (isHorizontalSide(tSide) ? tOff : 0)

  if (params.lineType === 'straight') {
    return buildOffsetStraightGeometry(sx, sy, tx, ty, plan, params.label, extraOccupiedLabels)
  }

  if (params.lineType === 'bezier') {
    return buildOffsetBezierGeometry(
      sx,
      sy,
      tx,
      ty,
      params.sourcePosition,
      params.targetPosition,
      plan,
      params.label
    )
  }

  const spine = buildOrthogonalSpine(
    sx,
    sy,
    params.sourcePosition,
    tx,
    ty,
    params.targetPosition,
    plan
  )
  const path = buildRoundedOrthogonalSvgPath(
    spine,
    params.lineType === 'step' ? 0 : DEFAULT_CORNER_RADIUS
  )
  const picked = pickBestOrthogonalLabelPosition(spine, params.label, plan, extraOccupiedLabels)

  return {
    path,
    sourceX: sx,
    sourceY: sy,
    targetX: tx,
    targetY: ty,
    labelX: picked.x,
    labelY: picked.y,
    points: spine,
    labelBox: picked.box,
  }
}

/**
 * Computes graph-wide structural routing plans for all edges:
 * - minimum-crossing port face offsets (flat node faces only; tips stay anchored)
 * - parallel/bidirectional curve & lane separation
 * - orthogonal bend corridor de-conflicting
 * - non-endpoint obstacle boxes & progressive label collision footprints
 */
export function computeGraphEdgeRoutingPlans(
  nodes: readonly GraphNodeLike[],
  edges: readonly RoutedEdgeInput[],
  sizeMap: NodeSizeMap = UI_DEFAULT_NODE_SIZES
): Map<string, EdgeRoutePlan> {
  const nodeById = new Map<string, GraphNodeLike>()
  const boxById = new Map<string, NodeBox>()
  const allObstacleBoxes: NodeBox[] = []
  for (const node of nodes) {
    nodeById.set(node.id, node)
    const box = getNodeBox(node, sizeMap)
    boxById.set(node.id, box)
    if (isObstacleShape(readShape(node))) {
      allObstacleBoxes.push(box)
    }
  }

  const { sourceOffsets, targetOffsets } = computePortOffsets(edges, nodeById, boxById)
  const pairLanes = computePairLanes(edges)
  const { bendOffsets, detourLanes } = computeChannelOffsets(
    edges,
    boxById,
    sourceOffsets,
    targetOffsets
  )

  const plans = new Map<string, EdgeRoutePlan>()
  const placedLabels: LabelBox[] = []

  // Process shorter/horizontal edges first so main backbone labels hold natural centerlines
  const orderedEdges = [...edges].sort((a, b) => {
    const as = boxById.get(a.source)
    const at = boxById.get(a.target)
    const bs = boxById.get(b.source)
    const bt = boxById.get(b.target)
    const aDist =
      as && at ? Math.hypot(at.x - as.x, at.y - as.y) + Math.abs(at.y - as.y) * 0.5 : 0
    const bDist =
      bs && bt ? Math.hypot(bt.x - bs.x, bt.y - bs.y) + Math.abs(bt.y - bs.y) * 0.5 : 0
    if (aDist !== bDist) return aDist - bDist
    return a.id.localeCompare(b.id)
  })

  for (const edge of orderedEdges) {
    const pair = pairLanes.get(edge.id) ?? { pairIndex: 0, pairCount: 1, pairSign: 1 as const }
    const sBox = boxById.get(edge.source) ?? null
    const tBox = boxById.get(edge.target) ?? null

    const plan: EdgeRoutePlan = {
      edgeId: edge.id,
      sourcePortOffset: sourceOffsets.get(edge.id) ?? 0,
      targetPortOffset: targetOffsets.get(edge.id) ?? 0,
      pairIndex: pair.pairIndex,
      pairCount: pair.pairCount,
      pairSign: pair.pairSign,
      bendOffset: bendOffsets.get(edge.id) ?? 0,
      detourLane: detourLanes.get(edge.id) ?? 0,
      obstacles: allObstacleBoxes,
      sourceBox: sBox,
      targetBox: tBox,
      occupiedLabels: placedLabels,
      occupiedLabelCount: placedLabels.length,
    }
    plans.set(edge.id, plan)

    if (sBox && tBox) {
      const { sourceSide, targetSide } = inferSidesFromBoxes(
        sBox,
        tBox,
        edge.sourceHandle,
        edge.targetHandle
      )
      const sAnchor = getBoxAnchor(sBox, sourceSide)
      const tAnchor = getBoxAnchor(tBox, targetSide)
      const sourcePosition = sideToPosition(sourceSide)
      const targetPosition = sideToPosition(targetSide)
      const lineType = edge.data?.lineType ?? 'smooth'
      const label = edge.data?.label
      const resolved = resolveRoutedEdgeGeometry(
        {
          id: edge.id,
          lineType,
          label,
          sourceX: sAnchor.x,
          sourceY: sAnchor.y,
          sourcePosition,
          targetX: tAnchor.x,
          targetY: tAnchor.y,
          targetPosition,
        },
        plan
      )
      plan.resolvedGeometry = resolved
      plan.resolvedSourceX = sAnchor.x
      plan.resolvedSourceY = sAnchor.y
      plan.resolvedTargetX = tAnchor.x
      plan.resolvedTargetY = tAnchor.y
      plan.resolvedSourcePosition = sourcePosition
      plan.resolvedTargetPosition = targetPosition
      plan.resolvedLineType = lineType
      plan.resolvedLabel = label ?? ''

      if (label?.trim() && resolved.labelBox) {
        placedLabels.push(resolved.labelBox)
      }
    }
  }

  return plans
}

/**
 * Computes full geometry (`path`, endpoints, `labelX`/`labelY`) for all graph edges.
 */
export function computeGraphEdgeRoutes(
  nodes: readonly GraphNodeLike[],
  edges: readonly RoutedEdgeInput[],
  sizeMap: NodeSizeMap = UI_DEFAULT_NODE_SIZES
): Map<string, RoutedEdgeGeometry> {
  const plans = computeGraphEdgeRoutingPlans(nodes, edges, sizeMap)
  const boxById = new Map(nodes.map((n) => [n.id, getNodeBox(n, sizeMap)]))
  const routes = new Map<string, RoutedEdgeGeometry>()

  for (const edge of edges) {
    const plan = plans.get(edge.id)
    if (plan?.resolvedGeometry) {
      routes.set(edge.id, plan.resolvedGeometry)
      continue
    }
    const sBox = boxById.get(edge.source)
    const tBox = boxById.get(edge.target)
    if (!sBox || !tBox) continue
    const { sourceSide, targetSide } = inferSidesFromBoxes(
      sBox,
      tBox,
      edge.sourceHandle,
      edge.targetHandle
    )
    const sAnchor = getBoxAnchor(sBox, sourceSide)
    const tAnchor = getBoxAnchor(tBox, targetSide)
    routes.set(
      edge.id,
      resolveRoutedEdgeGeometry(
        {
          id: edge.id,
          lineType: edge.data?.lineType ?? 'smooth',
          label: edge.data?.label,
          sourceX: sAnchor.x,
          sourceY: sAnchor.y,
          sourcePosition: sideToPosition(sourceSide),
          targetX: tAnchor.x,
          targetY: tAnchor.y,
          targetPosition: sideToPosition(targetSide),
        },
        plan
      )
    )
  }

  return routes
}
