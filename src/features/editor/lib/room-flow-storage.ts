import {
  LiveMap,
  LiveObject,
  type Json,
  type JsonObject,
  type LsonObject,
} from '@liveblocks/client'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'

export type LiveElementObject = LiveObject<LsonObject>
export type LiveElementMap = LiveMap<string, LiveElementObject>
export type LiveFlowObject = LiveObject<{ nodes: LiveElementMap; edges: LiveElementMap }>

export interface RoomStorageRoot {
  get(key: 'flow'): unknown
  set(key: 'flow', value: LiveFlowObject): void
}

export interface RoomFlowNodeInput {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  data?: Record<string, unknown>
  style?: Record<string, unknown> | object
  zIndex?: number
  width?: number
  height?: number
}

export interface RoomFlowEdgeInput {
  id: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  markerEnd?: unknown
  data?: Record<string, unknown>
}

export interface RoomFlowSnapshot {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
}

export interface RoomFlowPreSnapshot {
  nodes: Array<{
    id?: string
    type?: string
    position?: { x?: number; y?: number }
    data?: Record<string, unknown>
    style?: Record<string, unknown> | object
    zIndex?: number
    width?: number
    height?: number
  }>
  edges: Array<{
    id?: string
    source?: string
    target?: string
    sourceHandle?: string | null
    targetHandle?: string | null
    type?: string
    markerEnd?: unknown
    data?: Record<string, unknown>
  }>
}

export const EMPTY_ROOM_FLOW_SNAPSHOT: RoomFlowSnapshot = { nodes: [], edges: [] }

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isJsonValue(value: unknown): value is Json {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return true
  }
  if (typeof value === 'number') {
    return Number.isFinite(value)
  }
  if (Array.isArray(value)) {
    return value.every(isJsonValue)
  }
  if (isPlainRecord(value)) {
    return Object.values(value).every(isJsonValue)
  }
  return false
}

export function sanitizeJsonValue(value: unknown): Json | undefined {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined
  }
  if (Array.isArray(value)) {
    const items: Json[] = []
    for (const entry of value) {
      const sanitized = sanitizeJsonValue(entry)
      if (sanitized === undefined) return undefined
      items.push(sanitized)
    }
    return items
  }
  if (isPlainRecord(value)) {
    const out: JsonObject = {}
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue
      const sanitized = sanitizeJsonValue(v)
      if (sanitized !== undefined) {
        out[k] = sanitized
      }
    }
    return out
  }
  return undefined
}

/** Keeps only JSON-serializable entries so values remain valid in Liveblocks storage. */
export function toJsonObject(data: Record<string, unknown> | object | undefined): JsonObject {
  if (!data || typeof data !== 'object') return {}
  const props: JsonObject = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    const sanitized = sanitizeJsonValue(value)
    if (sanitized !== undefined) {
      props[key] = sanitized
    }
  }
  return props
}

function jsonEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

function toSnapshotList<T>(source: unknown): T[] {
  if (source instanceof Map) {
    return Array.from(source.values(), (value) => value as T)
  }
  if (isPlainRecord(source)) {
    return Object.values(source).map((value) => value as T)
  }
  return []
}

/**
 * Selector for Liveblocks `useStorage` that reads the `flow` CRDT into plain
 * React Flow node/edge arrays. Returns an empty snapshot when `root.flow` is
 * uninitialized.
 */
export function readRoomFlowSnapshot(root: unknown): RoomFlowSnapshot {
  if (!isPlainRecord(root) || !isPlainRecord(root.flow)) {
    return EMPTY_ROOM_FLOW_SNAPSHOT
  }
  return {
    nodes: toSnapshotList<CanvasNode>(root.flow.nodes),
    edges: toSnapshotList<CanvasEdge>(root.flow.edges),
  }
}

export function toLiveFlow(value: unknown): LiveFlowObject | undefined {
  if (!(value instanceof LiveObject)) return undefined
  if (!(value.get('nodes') instanceof LiveMap)) return undefined
  if (!(value.get('edges') instanceof LiveMap)) return undefined
  return value as LiveFlowObject
}

function buildLiveNode(node: RoomFlowNodeInput): LiveElementObject {
  const position = toJsonObject({
    x:
      typeof node.position?.x === 'number' && Number.isFinite(node.position.x)
        ? node.position.x
        : 0,
    y:
      typeof node.position?.y === 'number' && Number.isFinite(node.position.y)
        ? node.position.y
        : 0,
  })
  const styleObj = node.style ? toJsonObject(node.style) : undefined
  return new LiveObject<LsonObject>({
    id: node.id,
    type: node.type || 'canvasNode',
    position,
    data: new LiveObject<LsonObject>(toJsonObject(node.data)),
    ...(styleObj && Object.keys(styleObj).length > 0 ? { style: styleObj } : {}),
    ...(typeof node.zIndex === 'number' && Number.isFinite(node.zIndex)
      ? { zIndex: node.zIndex }
      : {}),
    ...(typeof node.width === 'number' && Number.isFinite(node.width) ? { width: node.width } : {}),
    ...(typeof node.height === 'number' && Number.isFinite(node.height)
      ? { height: node.height }
      : {}),
  })
}

function buildLiveEdge(edge: RoomFlowEdgeInput): LiveElementObject {
  const markerEnd = edge.markerEnd !== undefined ? sanitizeJsonValue(edge.markerEnd) : undefined
  return new LiveObject<LsonObject>({
    id: edge.id,
    source: edge.source ?? '',
    target: edge.target ?? '',
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    type: edge.type || 'canvasEdge',
    ...(markerEnd !== undefined ? { markerEnd } : {}),
    data: new LiveObject<LsonObject>(toJsonObject(edge.data)),
  })
}

function isFreehandElement(nodeObj: LiveElementObject): boolean {
  if (nodeObj.get('type') === 'freehandNode') return true
  const dataObj = nodeObj.get('data')
  if (!(dataObj instanceof LiveObject)) return false
  return dataObj.get('shape') === 'freehand' || Boolean(dataObj.get('pathData'))
}

/**
 * Replaces or initializes the room's Liveblocks `flow` CRDT from a serialized
 * snapshot or template. Returns `false` if aborted (for example when
 * `onlyIfEmpty` is set and the room was populated in the meantime, or when an
 * existing `flow` value is malformed).
 */
export function hydrateRoomFlow(
  storage: RoomStorageRoot,
  graph: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
  options: { onlyIfEmpty?: boolean } = {}
): boolean {
  const validNodes = graph.nodes.filter(
    (node): node is RoomFlowNodeInput => typeof node.id === 'string' && node.id.length > 0
  )
  const validEdges = graph.edges.filter(
    (edge): edge is RoomFlowEdgeInput => typeof edge.id === 'string' && edge.id.length > 0
  )

  const rawFlow = storage.get('flow')
  if (rawFlow === undefined) {
    const nodesMap: LiveElementMap = new LiveMap()
    const edgesMap: LiveElementMap = new LiveMap()
    for (const node of validNodes) {
      nodesMap.set(node.id, buildLiveNode(node))
    }
    for (const edge of validEdges) {
      edgesMap.set(edge.id, buildLiveEdge(edge))
    }
    storage.set('flow', new LiveObject({ nodes: nodesMap, edges: edgesMap }))
    return true
  }

  const flow = toLiveFlow(rawFlow)
  if (!flow) return false

  const nodesMap = flow.get('nodes')
  const edgesMap = flow.get('edges')

  if (options.onlyIfEmpty && (nodesMap.size > 0 || edgesMap.size > 0)) {
    return false
  }

  for (const key of Array.from(nodesMap.keys())) {
    nodesMap.delete(key)
  }
  for (const node of validNodes) {
    nodesMap.set(node.id, buildLiveNode(node))
  }

  for (const key of Array.from(edgesMap.keys())) {
    edgesMap.delete(key)
  }
  for (const edge of validEdges) {
    edgesMap.set(edge.id, buildLiveEdge(edge))
  }

  return true
}

function reconcileElementData(
  dataObj: LiveObject<LsonObject>,
  generatedData: Record<string, unknown> | undefined,
  snapshotData: Record<string, unknown> | undefined
): void {
  if (!generatedData) return
  for (const [field, rawValue] of Object.entries(generatedData)) {
    if (rawValue === undefined) continue
    const value = sanitizeJsonValue(rawValue)
    if (value === undefined) continue
    const snapshotValue = snapshotData ? snapshotData[field] : undefined
    if (jsonEquals(value, snapshotValue)) continue
    dataObj.set(field, value)
  }
}

function reconcileLiveNode(
  existing: LiveElementObject,
  node: RoomFlowNodeInput,
  snapshotNode: RoomFlowPreSnapshot['nodes'][number] | undefined
): void {
  const nextType = node.type || 'canvasNode'
  if (snapshotNode?.type !== nextType) {
    existing.set('type', nextType)
  }

  if (node.position) {
    const nextPosition = {
      x:
        typeof node.position.x === 'number' && Number.isFinite(node.position.x)
          ? node.position.x
          : 0,
      y:
        typeof node.position.y === 'number' && Number.isFinite(node.position.y)
          ? node.position.y
          : 0,
    }
    const snapshotPosition = snapshotNode?.position
    if (
      !snapshotPosition ||
      snapshotPosition.x !== nextPosition.x ||
      snapshotPosition.y !== nextPosition.y
    ) {
      existing.set('position', nextPosition)
    }
  }

  if (node.style) {
    const nextStyle = toJsonObject(node.style)
    if (Object.keys(nextStyle).length > 0 && !jsonEquals(nextStyle, snapshotNode?.style)) {
      existing.set('style', nextStyle)
    }
  }

  if (
    typeof node.zIndex === 'number' &&
    Number.isFinite(node.zIndex) &&
    snapshotNode?.zIndex !== node.zIndex
  ) {
    existing.set('zIndex', node.zIndex)
  }
  if (
    typeof node.width === 'number' &&
    Number.isFinite(node.width) &&
    snapshotNode?.width !== node.width
  ) {
    existing.set('width', node.width)
  }
  if (
    typeof node.height === 'number' &&
    Number.isFinite(node.height) &&
    snapshotNode?.height !== node.height
  ) {
    existing.set('height', node.height)
  }

  const dataObj = existing.get('data')
  if (dataObj instanceof LiveObject) {
    reconcileElementData(dataObj, node.data, snapshotNode?.data)
  } else {
    existing.set('data', new LiveObject<LsonObject>(toJsonObject(node.data)))
  }
}

function reconcileLiveEdge(
  existing: LiveElementObject,
  edge: RoomFlowEdgeInput,
  snapshotEdge: RoomFlowPreSnapshot['edges'][number] | undefined
): void {
  const nextSource = edge.source ?? ''
  const nextTarget = edge.target ?? ''
  const nextSourceHandle = edge.sourceHandle ?? null
  const nextTargetHandle = edge.targetHandle ?? null

  if ((snapshotEdge?.source ?? '') !== nextSource) existing.set('source', nextSource)
  if ((snapshotEdge?.target ?? '') !== nextTarget) existing.set('target', nextTarget)
  if ((snapshotEdge?.sourceHandle ?? null) !== nextSourceHandle) {
    existing.set('sourceHandle', nextSourceHandle)
  }
  if ((snapshotEdge?.targetHandle ?? null) !== nextTargetHandle) {
    existing.set('targetHandle', nextTargetHandle)
  }

  const nextType = edge.type || 'canvasEdge'
  if ((snapshotEdge?.type || 'canvasEdge') !== nextType) {
    existing.set('type', nextType)
  }

  const sanitizedMarkerEnd =
    edge.markerEnd !== undefined ? sanitizeJsonValue(edge.markerEnd) : undefined
  if (sanitizedMarkerEnd !== undefined) {
    if (!jsonEquals(sanitizedMarkerEnd, snapshotEdge?.markerEnd)) {
      existing.set('markerEnd', sanitizedMarkerEnd)
    }
  } else if (snapshotEdge?.markerEnd !== undefined) {
    existing.delete('markerEnd')
  }

  const dataObj = existing.get('data')
  if (dataObj instanceof LiveObject) {
    reconcileElementData(dataObj, edge.data, snapshotEdge?.data)
  } else {
    existing.set('data', new LiveObject<LsonObject>(toJsonObject(edge.data)))
  }
}

/**
 * Applies AI-generated graph updates onto the live `flow` CRDT while preserving
 * concurrent collaborator edits on untouched fields, collaborator-added elements
 * created after `preSnapshot`, and freehand drawings.
 */
export function reconcileRoomFlow(
  storage: RoomStorageRoot,
  generated: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
  preSnapshot: RoomFlowPreSnapshot
): boolean {
  const generatedNodes = generated.nodes.filter(
    (node): node is RoomFlowNodeInput => typeof node.id === 'string' && node.id.length > 0
  )
  const generatedEdges = generated.edges.filter(
    (edge): edge is RoomFlowEdgeInput => typeof edge.id === 'string' && edge.id.length > 0
  )

  const rawFlow = storage.get('flow')
  if (rawFlow === undefined) {
    return hydrateRoomFlow(storage, { nodes: generatedNodes, edges: generatedEdges })
  }

  const flow = toLiveFlow(rawFlow)
  if (!flow) return false

  const generatedNodeIds = new Set(generatedNodes.map((n) => n.id))
  const generatedEdgeIds = new Set(generatedEdges.map((e) => e.id))

  const snapshotNodeIds = new Set(
    preSnapshot.nodes.map((n) => n.id).filter((id): id is string => typeof id === 'string')
  )
  const snapshotEdgeIds = new Set(
    preSnapshot.edges.map((e) => e.id).filter((id): id is string => typeof id === 'string')
  )

  const snapshotNodesById = new Map(
    preSnapshot.nodes
      .filter(
        (n): n is RoomFlowPreSnapshot['nodes'][number] & { id: string } => typeof n.id === 'string'
      )
      .map((n) => [n.id, n])
  )
  const snapshotEdgesById = new Map(
    preSnapshot.edges
      .filter(
        (e): e is RoomFlowPreSnapshot['edges'][number] & { id: string } => typeof e.id === 'string'
      )
      .map((e) => [e.id, e])
  )

  const nodesMap = flow.get('nodes')
  const edgesMap = flow.get('edges')

  for (const key of Array.from(nodesMap.keys())) {
    if (generatedNodeIds.has(key)) continue
    if (!snapshotNodeIds.has(key)) continue
    const nodeObj = nodesMap.get(key)
    if (!nodeObj || isFreehandElement(nodeObj)) continue
    nodesMap.delete(key)
  }

  for (const key of Array.from(edgesMap.keys())) {
    if (generatedEdgeIds.has(key)) continue
    if (!snapshotEdgeIds.has(key)) continue
    edgesMap.delete(key)
  }

  for (const node of generatedNodes) {
    const existing = nodesMap.get(node.id)
    if (existing) {
      reconcileLiveNode(existing, node, snapshotNodesById.get(node.id))
    } else {
      nodesMap.set(node.id, buildLiveNode(node))
    }
  }

  for (const edge of generatedEdges) {
    const existing = edgesMap.get(edge.id)
    if (existing) {
      reconcileLiveEdge(existing, edge, snapshotEdgesById.get(edge.id))
    } else {
      edgesMap.set(edge.id, buildLiveEdge(edge))
    }
  }

  return true
}

/** Clears transient AI diff badges across all nodes in room storage. */
export function clearRoomFlowDiffs(storage: RoomStorageRoot): void {
  const flow = toLiveFlow(storage.get('flow'))
  if (!flow) return
  const nodesMap = flow.get('nodes')
  for (const nodeObj of nodesMap.values()) {
    const dataObj = nodeObj.get('data')
    if (dataObj instanceof LiveObject && dataObj.get('diff')) {
      dataObj.set('diff', null)
    }
  }
}
