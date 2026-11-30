import { v } from 'convex/values'

/**
 * Validators for the canvas snapshot persisted on `projects.canvasSnapshot`.
 *
 * Written by `projects.create` (template hydration) and the canvas save route
 * (which sanitizes untrusted client payloads into this shape); read by the
 * dashboard canvas preview and the search engine. `v.object` allows extra
 * fields, so additional client-side node data can be added without breaking
 * stored snapshots.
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
