import { v } from 'convex/values'

/**
 * Validators for the canvas snapshot persisted on `projects.canvasSnapshot`.
 *
 * Written by `projects.create` (template hydration), client autosave, and the
 * `/api/canvas/save` route; read by the dashboard canvas preview and the search
 * engine. `v.object` allows extra fields, so additional client-side node data
 * can be added without breaking stored snapshots.
 */
export const canvasSnapshotNodeValidator = v.object({
  id: v.string(),
  x: v.number(),
  y: v.number(),
  shape: v.string(),
  color: v.string(),
  label: v.optional(v.string()),
})

export const canvasSnapshotEdgeValidator = v.object({
  source: v.string(),
  target: v.string(),
  label: v.optional(v.string()),
})

export const canvasSnapshotValidator = v.object({
  nodes: v.array(canvasSnapshotNodeValidator),
  edges: v.array(canvasSnapshotEdgeValidator),
})

export interface CanvasSnapshotNode {
  id: string
  x: number
  y: number
  shape: string
  color: string
  label?: string
}

export interface CanvasSnapshotEdge {
  source: string
  target: string
  label?: string
}

export interface CanvasSnapshot {
  nodes: CanvasSnapshotNode[]
  edges: CanvasSnapshotEdge[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/**
 * Projects live React Flow elements, template blueprints, or untrusted JSON
 * payloads into the canonical `CanvasSnapshot` persisted on Convex projects.
 */
export function toCanvasSnapshot(nodes: readonly unknown[], edges: readonly unknown[]): CanvasSnapshot {
  const snapshotNodes: CanvasSnapshotNode[] = []
  for (const raw of nodes) {
    const node = asRecord(raw)
    if (!node || typeof node.id !== 'string' || !node.id) continue
    const pos = asRecord(node.position)
    const data = asRecord(node.data)
    const x = typeof pos?.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0
    const y = typeof pos?.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0
    const shape = typeof data?.shape === 'string' && data.shape ? data.shape : 'rectangle'
    const color = typeof data?.color === 'string' && data.color ? data.color : 'default'
    const label = typeof data?.label === 'string' ? data.label : undefined
    snapshotNodes.push({ id: node.id, x, y, shape, color, label })
  }

  const snapshotEdges: CanvasSnapshotEdge[] = []
  for (const raw of edges) {
    const edge = asRecord(raw)
    if (!edge || typeof edge.source !== 'string' || !edge.source) continue
    if (typeof edge.target !== 'string' || !edge.target) continue
    const data = asRecord(edge.data)
    const label = typeof data?.label === 'string' ? data.label : undefined
    snapshotEdges.push({ source: edge.source, target: edge.target, label })
  }

  return { nodes: snapshotNodes, edges: snapshotEdges }
}
