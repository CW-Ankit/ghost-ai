import type { CSSProperties } from 'react'
import type { SerializedCanvas, SerializedCanvasEdge, SerializedCanvasNode } from '@/lib/canvas/types'

/**
 * Pure structural fingerprint to detect real canvas node/edge changes.
 * Covers every persisted field (position, style, and the full data payload so
 * opacity/fontSize/textAlign/borderStyle/locked and edge line/arrow style
 * changes all invalidate the fingerprint). Subpixel positioning is rounded to
 * avoid jitter saves, and object keys are canonicalized (sorted) so property
 * insertion order differences between collaborators don't cause false saves.
 */
function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stableValue)
  }
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>
    return Object.keys(source)
      .sort()
      .reduce<Record<string, unknown>>((sorted, key) => {
        sorted[key] = stableValue(source[key])
        return sorted
      }, {})
  }
  return value
}

interface FingerprintNode {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  width?: number
  height?: number
  zIndex?: number
  style?: CSSProperties | Record<string, unknown> | null
  data?: Record<string, unknown>
}

interface FingerprintEdge {
  id: string
  type?: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
  markerEnd?: unknown
  data?: Record<string, unknown>
}

export function getCanvasFingerprint(
  nodeList: FingerprintNode[] | null | undefined,
  edgeList: FingerprintEdge[] | null | undefined
): string {
  try {
    const simplifiedNodes = (nodeList ?? []).map((n) => ({
      id: n.id,
      type: n.type || 'canvasNode',
      x: Math.round(n.position?.x ?? 0),
      y: Math.round(n.position?.y ?? 0),
      width: n.width ?? null,
      height: n.height ?? null,
      zIndex: n.zIndex ?? null,
      style: stableValue(n.style ?? null),
      data: stableValue(n.data ?? {}),
    }))

    const simplifiedEdges = (edgeList ?? []).map((e) => ({
      id: e.id,
      type: e.type || 'canvasEdge',
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      markerEnd: stableValue(e.markerEnd ?? null),
      data: stableValue(e.data ?? {}),
    }))

    return JSON.stringify({ nodes: simplifiedNodes, edges: simplifiedEdges })
  } catch {
    return ''
  }
}

/**
 * Generates a collision-safe node id. A random suffix is appended because
 * Date.now() alone collides across collaborators creating nodes in the same
 * millisecond.
 */
export function createCanvasNodeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Registry of node ids this client just created that should auto-enter edit
 * mode once. Text nodes remount on scroll (onlyRenderVisibleElements), so the
 * flag is consumed on first read instead of living in node data.
 */
const autoEditNodeIds = new Set<string>()

export function markNodeForAutoEdit(nodeId: string): void {
  autoEditNodeIds.add(nodeId)
}

export function consumeNodeAutoEdit(nodeId: string): boolean {
  if (!autoEditNodeIds.has(nodeId)) return false
  autoEditNodeIds.delete(nodeId)
  return true
}

/**
 * True when a keyboard event target is an element that consumes typing
 * (inputs, textareas, selects, contentEditable) or sits inside a modal dialog.
 */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return true
  if (target.closest('[role="dialog"]')) return true
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

/**
 * Validates an untrusted canvas snapshot (blob JSON, Convex template) at the
 * system boundary before it is written into Liveblocks storage.
 */
function isSerializedNode(value: unknown): value is SerializedCanvasNode {
  if (value === null || typeof value !== 'object') return false
  const node = value as Record<string, unknown>
  return typeof node.id === 'string' && node.position !== null && typeof node.position === 'object'
}

function isSerializedEdge(value: unknown): value is SerializedCanvasEdge {
  if (value === null || typeof value !== 'object') return false
  const edge = value as Record<string, unknown>
  return typeof edge.id === 'string' && typeof edge.source === 'string' && typeof edge.target === 'string'
}

export function parseCanvasSnapshot(payload: unknown): SerializedCanvas | null {
  if (payload === null || typeof payload !== 'object') return null
  const source = payload as Record<string, unknown>
  if (!Array.isArray(source.nodes) || !Array.isArray(source.edges)) return null
  if (!source.nodes.every(isSerializedNode) || !source.edges.every(isSerializedEdge)) return null
  return {
    nodes: source.nodes,
    edges: source.edges,
  }
}
