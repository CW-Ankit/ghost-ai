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
