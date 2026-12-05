import type { CanvasEdge, CanvasNode, EdgeLineType } from '@/lib/canvas/types'
import type { ConnectorStyle } from '@/hooks/use-app-settings'
import { createCanvasNodeId } from './canvas-helpers'

export type AlignmentKind = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
export type DistributeAxis = 'horizontal' | 'vertical'
export type LayerOrderAction = 'front' | 'forward' | 'backward' | 'back'

export function getNodeDimensions(node: Pick<CanvasNode, 'style' | 'measured' | 'data'>): {
  width: number
  height: number
} {
  const measuredW = node.measured?.width
  const measuredH = node.measured?.height
  const styleW = typeof node.style?.width === 'number' ? node.style.width : undefined
  const styleH = typeof node.style?.height === 'number' ? node.style.height : undefined

  const defaultW = node.data?.shape === 'frame' ? 420 : node.data?.shape === 'circle' ? 96 : 160
  const defaultH = node.data?.shape === 'frame' ? 280 : node.data?.shape === 'circle' ? 96 : 76

  return {
    width: measuredW || styleW || defaultW,
    height: measuredH || styleH || defaultH,
  }
}

export function alignSelectedNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  alignment: AlignmentKind
): CanvasNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.data?.locked)
  if (targets.length < 2) return nodes

  const boxes = targets.map((n) => {
    const { width, height } = getNodeDimensions(n)
    return {
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      width,
      height,
      right: n.position.x + width,
      bottom: n.position.y + height,
    }
  })

  const minX = Math.min(...boxes.map((b) => b.x))
  const maxRight = Math.max(...boxes.map((b) => b.right))
  const centerX = (minX + maxRight) / 2
  const minY = Math.min(...boxes.map((b) => b.y))
  const maxBottom = Math.max(...boxes.map((b) => b.bottom))
  const centerY = (minY + maxBottom) / 2

  const byId = new Map(boxes.map((b) => [b.id, b]))

  return nodes.map((node) => {
    const box = byId.get(node.id)
    if (!box) return node

    let x = node.position.x
    let y = node.position.y
    if (alignment === 'left') x = minX
    else if (alignment === 'center') x = centerX - box.width / 2
    else if (alignment === 'right') x = maxRight - box.width
    else if (alignment === 'top') y = minY
    else if (alignment === 'middle') y = centerY - box.height / 2
    else if (alignment === 'bottom') y = maxBottom - box.height

    return { ...node, position: { x: Math.round(x), y: Math.round(y) } }
  })
}

export function distributeSelectedNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  axis: DistributeAxis
): CanvasNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.data?.locked)
  if (targets.length < 3) return nodes

  const items = targets.map((n) => {
    const { width, height } = getNodeDimensions(n)
    return { node: n, width, height }
  })

  const positionMap = new Map<string, { x: number; y: number }>()

  if (axis === 'horizontal') {
    const sorted = [...items].sort((a, b) => a.node.position.x - b.node.position.x)
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const totalSpan = last.node.position.x + last.width - first.node.position.x
    const occupied = sorted.reduce((sum, item) => sum + item.width, 0)
    const gap = (totalSpan - occupied) / (sorted.length - 1)
    let cursorX = first.node.position.x
    sorted.forEach((item) => {
      positionMap.set(item.node.id, { x: Math.round(cursorX), y: item.node.position.y })
      cursorX += item.width + gap
    })
  } else {
    const sorted = [...items].sort((a, b) => a.node.position.y - b.node.position.y)
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const totalSpan = last.node.position.y + last.height - first.node.position.y
    const occupied = sorted.reduce((sum, item) => sum + item.height, 0)
    const gap = (totalSpan - occupied) / (sorted.length - 1)
    let cursorY = first.node.position.y
    sorted.forEach((item) => {
      positionMap.set(item.node.id, { x: item.node.position.x, y: Math.round(cursorY) })
      cursorY += item.height + gap
    })
  }

  return nodes.map((node) => {
    const nextPos = positionMap.get(node.id)
    return nextPos ? { ...node, position: nextPos } : node
  })
}

export function getNodeZIndex(node: Pick<CanvasNode, 'zIndex' | 'style' | 'data'>): number {
  if (typeof node.zIndex === 'number') return node.zIndex
  if (typeof node.style?.zIndex === 'number') return node.style.zIndex
  return node.data?.shape === 'frame' ? -10 : 0
}

function reorderTier(
  tierNodes: CanvasNode[],
  selectedIds: Set<string>,
  action: LayerOrderAction
): CanvasNode[] {
  if (tierNodes.length <= 1) return tierNodes
  const selected = tierNodes.filter((n) => selectedIds.has(n.id))
  if (selected.length === 0) return tierNodes
  const rest = tierNodes.filter((n) => !selectedIds.has(n.id))

  if (action === 'front') return [...rest, ...selected]
  if (action === 'back') return [...selected, ...rest]

  const next = [...tierNodes]
  if (action === 'forward') {
    for (let i = next.length - 2; i >= 0; i -= 1) {
      if (selectedIds.has(next[i].id) && !selectedIds.has(next[i + 1].id)) {
        const tmp = next[i]
        next[i] = next[i + 1]
        next[i + 1] = tmp
      }
    }
    return next
  }

  for (let i = 1; i < next.length; i += 1) {
    if (selectedIds.has(next[i].id) && !selectedIds.has(next[i - 1].id)) {
      const tmp = next[i]
      next[i] = next[i - 1]
      next[i - 1] = tmp
    }
  }
  return next
}

/**
 * Reorders nodes deterministically by assigning normalized `zIndex` values
 * (required because Liveblocks stores nodes in an unordered `LiveMap` and
 * React Flow renders stack order via `node.zIndex`). Frames stay in a negative
 * background tier so regular nodes sent "to back" remain above container frames.
 */
export function reorderNodesLayer(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  action: LayerOrderAction
): CanvasNode[] {
  if (selectedIds.size === 0 || nodes.length === 0) return nodes

  const indexed = nodes.map((node, index) => ({
    node,
    index,
    z: getNodeZIndex(node),
  }))

  const frames = indexed
    .filter((entry) => entry.node.data?.shape === 'frame')
    .sort((a, b) => a.z - b.z || a.index - b.index)
    .map((entry) => entry.node)

  const foreground = indexed
    .filter((entry) => entry.node.data?.shape !== 'frame')
    .sort((a, b) => a.z - b.z || a.index - b.index)
    .map((entry) => entry.node)

  const orderedFrames = reorderTier(frames, selectedIds, action)
  const orderedForeground = reorderTier(foreground, selectedIds, action)

  const nextZMap = new Map<string, number>()
  const frameBase = -10 - orderedFrames.length
  orderedFrames.forEach((n, idx) => {
    nextZMap.set(n.id, frameBase + idx)
  })
  orderedForeground.forEach((n, idx) => {
    nextZMap.set(n.id, idx)
  })

  const orderedAll = [...orderedFrames, ...orderedForeground]
  return orderedAll.map((node) => {
    const nextZ = nextZMap.get(node.id) ?? 0
    if (node.style && 'zIndex' in node.style) {
      const { zIndex: _ignored, ...restStyle } = node.style
      return { ...node, zIndex: nextZ, style: restStyle }
    }
    return { ...node, zIndex: nextZ }
  })
}

/**
 * Resizes and repositions a Frame node to snugly wrap its enclosed children.
 */
export function fitFrameToEnclosedNodes(
  frameId: string,
  nodes: CanvasNode[],
  padding = 32
): CanvasNode[] {
  const frame = nodes.find((n) => n.id === frameId && n.data?.shape === 'frame')
  if (!frame || frame.data?.locked) return nodes

  const enclosedIds = new Set(findEnclosedNodeIds(frame, nodes))
  if (enclosedIds.size === 0) return nodes

  const children = nodes.filter((n) => enclosedIds.has(n.id))
  const boxes = children.map((n) => {
    const dim = getNodeDimensions(n)
    return {
      left: n.position.x,
      top: n.position.y,
      right: n.position.x + dim.width,
      bottom: n.position.y + dim.height,
    }
  })

  const minX = Math.min(...boxes.map((b) => b.left)) - padding
  const minY = Math.min(...boxes.map((b) => b.top)) - (padding + 10)
  const maxX = Math.max(...boxes.map((b) => b.right)) + padding
  const maxY = Math.max(...boxes.map((b) => b.bottom)) + padding

  const width = Math.max(200, Math.round(maxX - minX))
  const height = Math.max(140, Math.round(maxY - minY))

  return nodes.map((n) =>
    n.id === frameId
      ? {
          ...n,
          position: { x: Math.round(minX), y: Math.round(minY) },
          width,
          height,
          style: { ...n.style, width, height },
        }
      : n
  )
}

/**
 * Returns IDs of nodes whose visual centers fall inside the given Frame node's
 * bounds (excluding locked nodes and other frames), so dragging an Architecture
 * Container moves its child nodes smoothly with it.
 */
export function findEnclosedNodeIds(frameNode: CanvasNode, allNodes: CanvasNode[]): string[] {
  const frameDim = getNodeDimensions(frameNode)
  const left = frameNode.position.x
  const top = frameNode.position.y
  const right = left + frameDim.width
  const bottom = top + frameDim.height

  return allNodes
    .filter((candidate) => {
      if (candidate.id === frameNode.id) return false
      if (candidate.data?.shape === 'frame' || candidate.data?.locked) return false
      const dim = getNodeDimensions(candidate)
      const cx = candidate.position.x + dim.width / 2
      const cy = candidate.position.y + dim.height / 2
      return cx >= left && cx <= right && cy >= top && cy <= bottom
    })
    .map((n) => n.id)
}

/**
 * Picks optimal source/target handle IDs between two nodes based on the vector
 * separating their centers so drag-to-connect arrows exit and enter cleanly.
 */
export function resolveOptimalHandles(
  sourceNode: Pick<CanvasNode, 'position' | 'style' | 'measured' | 'data'>,
  targetNode: Pick<CanvasNode, 'position' | 'style' | 'measured' | 'data'>
): { sourceHandle: string; targetHandle: string } {
  const sDim = getNodeDimensions(sourceNode)
  const tDim = getNodeDimensions(targetNode)
  const sx = sourceNode.position.x + sDim.width / 2
  const sy = sourceNode.position.y + sDim.height / 2
  const tx = targetNode.position.x + tDim.width / 2
  const ty = targetNode.position.y + tDim.height / 2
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
  const dragCenterX = dragLeft + dragDim.width / 2
  const dragRight = dragLeft + dragDim.width
  const dragTop = draggedNode.position.y
  const dragCenterY = dragTop + dragDim.height / 2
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
  const layoutCandidates = nodes.filter(
    (n) =>
      !n.data?.locked &&
      n.data?.shape !== 'frame' &&
      n.data?.shape !== 'freehand' &&
      n.data?.shape !== 'text'
  )
  if (layoutCandidates.length === 0) return { nodes, edges }

  const candidateIds = new Set(layoutCandidates.map((n) => n.id))
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const id of candidateIds) {
    inDegree.set(id, 0)
    adj.set(id, [])
  }

  for (const edge of edges) {
    if (!candidateIds.has(edge.source) || !candidateIds.has(edge.target)) continue
    if (edge.source === edge.target) continue
    adj.get(edge.source)!.push(edge.target)
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
  }

  const layerById = new Map<string, number>()
  const queue: string[] = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(id)
      layerById.set(id, 0)
    }
  }

  const visited = new Set<string>()
  let head = 0
  while (head < queue.length) {
    const curr = queue[head++]
    visited.add(curr)
    const currLayer = layerById.get(curr) ?? 0
    for (const next of adj.get(curr) ?? []) {
      const nextLayer = Math.max(layerById.get(next) ?? 0, currLayer + 1)
      layerById.set(next, nextLayer)
      const rem = (inDegree.get(next) ?? 1) - 1
      inDegree.set(next, rem)
      if (rem === 0) queue.push(next)
    }
  }

  // Handle cycles cleanly: place any unvisited nodes after the deepest visited layer
  let maxLayer = 0
  for (const l of layerById.values()) maxLayer = Math.max(maxLayer, l)
  for (const n of layoutCandidates) {
    if (!visited.has(n.id)) {
      layerById.set(n.id, maxLayer + (layerById.size > visited.size ? 0 : 1))
    }
  }

  const layers = new Map<number, CanvasNode[]>()
  for (const n of layoutCandidates) {
    const layer = layerById.get(n.id) ?? 0
    const bucket = layers.get(layer) ?? []
    bucket.push(n)
    layers.set(layer, bucket)
  }

  const anchorX = Math.min(...layoutCandidates.map((n) => n.position.x))
  const anchorY = Math.min(...layoutCandidates.map((n) => n.position.y))
  const sortedLayerKeys = Array.from(layers.keys()).sort((a, b) => a - b)

  const xGap = 240
  const yGap = 116
  const nextPositions = new Map<string, { x: number; y: number }>()

  const maxRows = Math.max(...sortedLayerKeys.map((k) => layers.get(k)!.length))
  const totalHeight = Math.max(1, maxRows - 1) * yGap

  sortedLayerKeys.forEach((layerKey, colIdx) => {
    const colNodes = [...layers.get(layerKey)!].sort((a, b) => a.position.y - b.position.y)
    const colHeight = Math.max(0, colNodes.length - 1) * yGap
    const startY = anchorY + (totalHeight - colHeight) / 2
    colNodes.forEach((node, rowIdx) => {
      nextPositions.set(node.id, {
        x: Math.round(anchorX + colIdx * xGap),
        y: Math.round(startY + rowIdx * yGap),
      })
    })
  })

  const nextNodes = nodes.map((n) => {
    const pos = nextPositions.get(n.id)
    return pos ? { ...n, position: pos } : n
  })
  const nodeById = new Map(nextNodes.map((n) => [n.id, n]))

  const nextEdges = edges.map((e) => {
    if (!candidateIds.has(e.source) || !candidateIds.has(e.target)) return e
    const src = nodeById.get(e.source)
    const tgt = nodeById.get(e.target)
    if (!src || !tgt) return e
    const { sourceHandle, targetHandle } = resolveOptimalHandles(src, tgt)
    return { ...e, sourceHandle, targetHandle }
  })

  return { nodes: nextNodes, edges: nextEdges }
}
