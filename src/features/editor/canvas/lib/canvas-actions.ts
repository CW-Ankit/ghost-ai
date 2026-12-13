import {
  alignNodes,
  computeLayeredLayout,
  distributeNodes,
  findEnclosedChildIds,
  fitFrameAroundNodeIds,
  getNodeBox,
  getNodeZIndex as resolveNodeZIndex,
  NODE_COLORS,
  reorderNodesTiered,
  resolveOptimalHandles as resolveSharedOptimalHandles,
  UI_DEFAULT_NODE_SIZES,
  type AlignmentKind,
  type DistributeAxis,
  type LayerOrderAction,
} from '@/convex/lib/canvasGraph'
import type { CanvasEdge, CanvasNode, CanvasToolDefaults, EdgeLineType } from '@/lib/canvas/types'
import type { ConnectorStyle } from '@/hooks/use-app-settings'
import { createCanvasNodeId } from './canvas-helpers'
import { buildSmoothFreehandPath, simplifyFreehandPoints } from './rough-shape'

export type { AlignmentKind, DistributeAxis, LayerOrderAction }

export function getNodeDimensions(node: Pick<CanvasNode, 'style' | 'measured' | 'data'>): {
  width: number
  height: number
} {
  const box = getNodeBox(node, UI_DEFAULT_NODE_SIZES)
  return { width: box.width, height: box.height }
}

export function alignSelectedNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  alignment: AlignmentKind
): CanvasNode[] {
  return alignNodes(nodes, selectedIds, alignment, UI_DEFAULT_NODE_SIZES)
}

export function distributeSelectedNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  axis: DistributeAxis
): CanvasNode[] {
  return distributeNodes(nodes, selectedIds, axis, UI_DEFAULT_NODE_SIZES)
}

export function getNodeZIndex(node: Pick<CanvasNode, 'zIndex' | 'style' | 'data'>): number {
  return resolveNodeZIndex(node)
}

export function reorderNodesLayer(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  action: LayerOrderAction
): CanvasNode[] {
  return reorderNodesTiered(nodes, selectedIds, action)
}

/** Resizes and repositions a Frame node to snugly wrap its enclosed children. */
export function fitFrameToEnclosedNodes(
  frameId: string,
  nodes: CanvasNode[],
  padding = 32
): CanvasNode[] {
  const frame = nodes.find((n) => n.id === frameId && n.data?.shape === 'frame')
  if (!frame || frame.data?.locked) return nodes

  const enclosedIds = new Set(findEnclosedNodeIds(frame, nodes))
  if (enclosedIds.size === 0) return nodes

  const nextFrame = fitFrameAroundNodeIds(frame, enclosedIds, nodes, {
    padding,
    topExtra: 10,
    sizeMap: UI_DEFAULT_NODE_SIZES,
  })
  return nodes.map((n) => (n.id === frameId ? nextFrame : n))
}

/**
 * Returns IDs of unlocked non-frame nodes whose visual centers fall inside `frameNode`.
 */
export function findEnclosedNodeIds(frameNode: CanvasNode, allNodes: CanvasNode[]): string[] {
  return findEnclosedChildIds(frameNode, allNodes, UI_DEFAULT_NODE_SIZES)
}

/**
 * Picks optimal source/target handle IDs between two nodes based on the vector
 * separating their centers so drag-to-connect arrows exit and enter cleanly.
 */
export function resolveOptimalHandles(
  sourceNode: Pick<CanvasNode, 'position' | 'style' | 'measured' | 'data'>,
  targetNode: Pick<CanvasNode, 'position' | 'style' | 'measured' | 'data'>
): { sourceHandle: string; targetHandle: string } {
  return resolveSharedOptimalHandles(sourceNode, targetNode, UI_DEFAULT_NODE_SIZES)
}

/**
 * Maps app connector setting values (`bezier` | `straight` | `step`) to canvas edge line types.
 */
export function mapConnectorSettingToEdgeLineType(
  connectorStyle?: ConnectorStyle
): EdgeLineType {
  if (connectorStyle === 'straight') return 'straight'
  if (connectorStyle === 'bezier') return 'bezier'
  if (connectorStyle === 'step') return 'step'
  return 'smooth'
}

/**
 * Swaps source/target endpoints (and matching handle suffixes) of an edge.
 */
export function reverseCanvasEdge(edge: CanvasEdge): CanvasEdge {
  const swapHandle = (handle: string | null | undefined, from: 'source' | 'target', to: 'source' | 'target') => {
    if (!handle) return null
    return handle.endsWith(`-${from}`) ? `${handle.slice(0, -(from.length + 1))}-${to}` : handle
  }

  return {
    ...edge,
    source: edge.target,
    target: edge.source,
    sourceHandle: swapHandle(edge.targetHandle, 'target', 'source'),
    targetHandle: swapHandle(edge.sourceHandle, 'source', 'target'),
  }
}

/**
 * Clones selected nodes alongside any edges connecting two nodes inside the
 * selection, remapping edge endpoints to the newly generated node IDs.
 */
export function cloneSelectionWithEdges(
  sourceNodes: CanvasNode[],
  allEdges: CanvasEdge[],
  offset: { x: number; y: number } = { x: 24, y: 24 }
): { clonedNodes: CanvasNode[]; clonedEdges: CanvasEdge[] } {
  if (sourceNodes.length === 0) {
    return { clonedNodes: [], clonedEdges: [] }
  }

  const idMap = new Map<string, string>()
  const clonedNodes: CanvasNode[] = sourceNodes.map((node) => {
    const newId = createCanvasNodeId(node.data?.shape || 'node')
    idMap.set(node.id, newId)
    const { diff: _diff, ...restData } = node.data || { label: '', shape: 'rectangle', color: 'default' }
    return {
      ...node,
      id: newId,
      position: {
        x: Math.round(node.position.x + offset.x),
        y: Math.round(node.position.y + offset.y),
      },
      selected: true,
      data: { ...restData },
    }
  })

  const clonedEdges: CanvasEdge[] = allEdges
    .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
    .map((edge) => ({
      ...edge,
      id: createCanvasNodeId('edge'),
      source: idMap.get(edge.source)!,
      target: idMap.get(edge.target)!,
      selected: false,
      data: edge.data ? { ...edge.data } : {},
    }))

  return { clonedNodes, clonedEdges }
}

/**
 * Nudges selected unlocked nodes by (dx, dy) pixels in flow space.
 */
export function nudgeSelectedNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  dx: number,
  dy: number
): CanvasNode[] {
  if (selectedIds.size === 0 || (dx === 0 && dy === 0)) return nodes
  let changed = false
  const next = nodes.map((node) => {
    if (!selectedIds.has(node.id) || node.data?.locked) return node
    changed = true
    return {
      ...node,
      position: {
        x: Math.round(node.position.x + dx),
        y: Math.round(node.position.y + dy),
      },
    }
  })
  return changed ? next : nodes
}

export interface VerticalAlignmentGuide {
  x: number
  y1: number
  y2: number
}

export interface HorizontalAlignmentGuide {
  y: number
  x1: number
  x2: number
}

export interface AlignmentSnapResult {
  snappedX: number | null
  snappedY: number | null
  verticalGuide: VerticalAlignmentGuide | null
  horizontalGuide: HorizontalAlignmentGuide | null
}

/**
 * Computes Excalidraw/Figma-style magnetic alignment guides while dragging a node.
 * Checks left/center/right X anchors and top/middle/bottom Y anchors against
 * nearby nodes within `threshold` flow pixels.
 */
export function computeAlignmentGuides(
  draggedNode: CanvasNode,
  allNodes: CanvasNode[],
  excludeIds: Set<string> = new Set(),
  threshold = 6
): AlignmentSnapResult {
  const dragDim = getNodeDimensions(draggedNode)
  const dragLeft = draggedNode.position.x
  const dragRight = dragLeft + dragDim.width
  const dragTop = draggedNode.position.y
  const dragBottom = dragTop + dragDim.height

  let bestDx = threshold + 1
  let snappedX: number | null = null
  let verticalGuide: VerticalAlignmentGuide | null = null

  let bestDy = threshold + 1
  let snappedY: number | null = null
  let horizontalGuide: HorizontalAlignmentGuide | null = null

  for (const other of allNodes) {
    if (other.id === draggedNode.id || excludeIds.has(other.id)) continue
    if (other.data?.shape === 'freehand') continue

    const oDim = getNodeDimensions(other)
    const oLeft = other.position.x
    const oCenterX = oLeft + oDim.width / 2
    const oRight = oLeft + oDim.width
    const oTop = other.position.y
    const oCenterY = oTop + oDim.height / 2
    const oBottom = oTop + oDim.height

    const xCandidates: Array<{ targetX: number; guideX: number }> = [
      { targetX: oLeft, guideX: oLeft },
      { targetX: oCenterX - dragDim.width / 2, guideX: oCenterX },
      { targetX: oRight - dragDim.width, guideX: oRight },
      { targetX: oRight, guideX: oRight },
      { targetX: oLeft - dragDim.width, guideX: oLeft },
    ]

    for (const c of xCandidates) {
      const dist = Math.abs(dragLeft - c.targetX)
      if (dist < bestDx) {
        bestDx = dist
        snappedX = Math.round(c.targetX)
        verticalGuide = {
          x: c.guideX,
          y1: Math.min(dragTop, oTop) - 24,
          y2: Math.max(dragBottom, oBottom) + 24,
        }
      }
    }

    const yCandidates: Array<{ targetY: number; guideY: number }> = [
      { targetY: oTop, guideY: oTop },
      { targetY: oCenterY - dragDim.height / 2, guideY: oCenterY },
      { targetY: oBottom - dragDim.height, guideY: oBottom },
      { targetY: oBottom, guideY: oBottom },
      { targetY: oTop - dragDim.height, guideY: oTop },
    ]

    for (const c of yCandidates) {
      const dist = Math.abs(dragTop - c.targetY)
      if (dist < bestDy) {
        bestDy = dist
        snappedY = Math.round(c.targetY)
        horizontalGuide = {
          y: c.guideY,
          x1: Math.min(dragLeft, oLeft) - 24,
          x2: Math.max(dragRight, oRight) + 24,
        }
      }
    }
  }

  return {
    snappedX: bestDx <= threshold ? snappedX : null,
    snappedY: bestDy <= threshold ? snappedY : null,
    verticalGuide: bestDx <= threshold ? verticalGuide : null,
    horizontalGuide: bestDy <= threshold ? horizontalGuide : null,
  }
}

/**
 * Returns the smallest enclosing Frame node containing the given node's center,
 * used to highlight container drop targets while dragging.
 */
export function findEnclosingFrame(
  node: CanvasNode,
  allNodes: CanvasNode[]
): CanvasNode | null {
  if (node.data?.shape === 'frame') return null
  const dim = getNodeDimensions(node)
  const cx = node.position.x + dim.width / 2
  const cy = node.position.y + dim.height / 2

  let bestFrame: CanvasNode | null = null
  let bestArea = Infinity

  for (const candidate of allNodes) {
    if (candidate.id === node.id || candidate.data?.shape !== 'frame') continue
    const fDim = getNodeDimensions(candidate)
    if (
      cx >= candidate.position.x &&
      cx <= candidate.position.x + fDim.width &&
      cy >= candidate.position.y &&
      cy <= candidate.position.y + fDim.height
    ) {
      const area = fDim.width * fDim.height
      if (area < bestArea) {
        bestArea = area
        bestFrame = candidate
      }
    }
  }
  return bestFrame
}

function segmentIntersectsRect(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const minX = Math.min(p1.x, p2.x)
  const maxX = Math.max(p1.x, p2.x)
  const minY = Math.min(p1.y, p2.y)
  const maxY = Math.max(p1.y, p2.y)
  if (maxX < rx || minX > rx + rw || maxY < ry || minY > ry + rh) return false

  const samples = 6
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples
    const px = p1.x + (p2.x - p1.x) * t
    const py = p1.y + (p2.y - p1.y) * t
    if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) return true
  }
  return false
}

function pointToSegmentDistance(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/**
 * Finds unlocked nodes and edges intersected by a sweeping eraser pointer segment
 * in flow coordinates.
 */
export function findElementsHitBySegment(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): { nodeIds: string[]; edgeIds: string[] } {
  const nodeIds: string[] = []
  const nodeMap = new Map<string, CanvasNode>()
  for (const n of nodes) {
    nodeMap.set(n.id, n)
    if (n.data?.locked) continue
    const dim = getNodeDimensions(n)
    if (segmentIntersectsRect(p1, p2, n.position.x, n.position.y, dim.width, dim.height)) {
      nodeIds.push(n.id)
    }
  }

  const edgeIds: string[] = []
  const midEraser = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
  for (const e of edges) {
    const src = nodeMap.get(e.source)
    const tgt = nodeMap.get(e.target)
    if (!src || !tgt) continue
    const sDim = getNodeDimensions(src)
    const tDim = getNodeDimensions(tgt)
    const sCenter = { x: src.position.x + sDim.width / 2, y: src.position.y + sDim.height / 2 }
    const tCenter = { x: tgt.position.x + tDim.width / 2, y: tgt.position.y + tDim.height / 2 }
    const edgeMid = { x: (sCenter.x + tCenter.x) / 2, y: (sCenter.y + tCenter.y) / 2 }
    if (
      pointToSegmentDistance(midEraser, sCenter, tCenter) <= 18 ||
      pointToSegmentDistance(edgeMid, p1, p2) <= 20
    ) {
      edgeIds.push(e.id)
    }
  }

  return { nodeIds, edgeIds }
}

/**
 * Arranges unlocked architecture nodes into a clean left-to-right topological
 * layered layout while preserving frames, freehand ink, text notes, and locked
 * nodes. Also updates connector handles between laid-out nodes.
 */
export function autoLayoutCanvasGraph(
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  return computeLayeredLayout(nodes, edges, {
    direction: 'LR',
    colGap: 110,
    rowGap: 60,
    anchorMode: 'candidates',
    sizeMap: UI_DEFAULT_NODE_SIZES,
    refitFrames: false,
  })
}

/** Builds a smoothed `freehandNode` from captured flow-space ink points. */
export function buildFreehandNodeFromPoints(
  points: ReadonlyArray<{ x: number; y: number }>,
  toolDefaults: CanvasToolDefaults
): CanvasNode | null {
  if (points.length < 2) return null
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  const width = Math.max(maxX - minX, 20)
  const height = Math.max(maxY - minY, 20)

  const localPoints = points.map((pt) => ({ x: pt.x - minX, y: pt.y - minY }))
  const simplified = simplifyFreehandPoints(localPoints, 1.35)
  const pathData = buildSmoothFreehandPath(simplified)
  const activeStroke = NODE_COLORS[toolDefaults.color]?.stroke || 'var(--text-primary)'

  return {
    id: createCanvasNodeId('freehand'),
    type: 'freehandNode',
    position: { x: minX, y: minY },
    style: { width, height },
    data: {
      label: '',
      shape: 'freehand',
      color: toolDefaults.color,
      pathData,
      viewBoxWidth: width,
      viewBoxHeight: height,
      strokeColor: activeStroke,
      strokeWidth: toolDefaults.strokeWidth,
      opacity: toolDefaults.opacity,
    },
  }
}

/** Computes constrained screen drag bounds (honoring Shift square aspect lock). */
export function resolveDragScreenBounds(drag: {
  start: { x: number; y: number }
  current: { x: number; y: number }
  shiftKey: boolean
}): {
  left: number
  top: number
  endX: number
  endY: number
  width: number
  height: number
} {
  let endX = drag.current.x
  let endY = drag.current.y
  if (drag.shiftKey) {
    const size = Math.max(Math.abs(endX - drag.start.x), Math.abs(endY - drag.start.y))
    endX = drag.start.x + Math.sign(endX - drag.start.x || 1) * size
    endY = drag.start.y + Math.sign(endY - drag.start.y || 1) * size
  }
  return {
    left: Math.min(drag.start.x, endX),
    top: Math.min(drag.start.y, endY),
    endX,
    endY,
    width: Math.abs(endX - drag.start.x),
    height: Math.abs(endY - drag.start.y),
  }
}

/** Returns the top-most non-frame node (falling back to frame) hit at `flowPos`. */
export function findNodeAtFlowPosition(
  nodes: readonly CanvasNode[],
  flowPos: { x: number; y: number },
  excludeId?: string
): CanvasNode | null {
  const candidates = nodes.filter((n) => {
    if (n.id === excludeId) return false
    const { width, height } = getNodeDimensions(n)
    return (
      flowPos.x >= n.position.x &&
      flowPos.x <= n.position.x + width &&
      flowPos.y >= n.position.y &&
      flowPos.y <= n.position.y + height
    )
  })
  return candidates.find((n) => n.data?.shape !== 'frame') ?? candidates[0] ?? null
}
