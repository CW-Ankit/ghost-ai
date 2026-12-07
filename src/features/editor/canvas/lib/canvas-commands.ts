import {
  CanvasEdge,
  CanvasNode,
  CanvasTool,
  CanvasToolDefaults,
  NODE_COLORS,
  NodeShape,
} from '@/lib/canvas/types'
import {
  cloneSelectionWithEdges,
  findEnclosedNodeIds,
  fitFrameToEnclosedNodes,
  LayerOrderAction,
  nudgeSelectedNodes,
  reorderNodesLayer,
} from './canvas-actions'
import { createCanvasNodeId, isEditableEventTarget, markNodeForAutoEdit } from './canvas-helpers'
import { hashNodeSeed } from './rough-shape'

export interface CanvasStoreAdapter {
  getNodes: () => CanvasNode[]
  getEdges: () => CanvasEdge[]
  setNodes: (updater: (nodes: CanvasNode[]) => CanvasNode[]) => void
  setEdges: (updater: (edges: CanvasEdge[]) => CanvasEdge[]) => void
  deleteElements: (elements: {
    nodes?: Array<{ id: string }>
    edges?: Array<{ id: string }>
  }) => void
}

const EDIT_NODE_LABEL_EVENT = 'ghost:edit-node-label'
const EDIT_EDGE_LABEL_EVENT = 'ghost:edit-edge-label'

export function requestEditNodeLabel(nodeId: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EDIT_NODE_LABEL_EVENT, { detail: { nodeId } }))
}

export function subscribeEditNodeLabel(nodeId: string, onEdit: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ nodeId?: string }>).detail
    if (detail?.nodeId === nodeId) onEdit()
  }
  window.addEventListener(EDIT_NODE_LABEL_EVENT, handler)
  return () => window.removeEventListener(EDIT_NODE_LABEL_EVENT, handler)
}

export function requestEditEdgeLabel(edgeId: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EDIT_EDGE_LABEL_EVENT, { detail: { edgeId } }))
}

export function subscribeEditEdgeLabel(edgeId: string, onEdit: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ edgeId?: string }>).detail
    if (detail?.edgeId === edgeId) onEdit()
  }
  window.addEventListener(EDIT_EDGE_LABEL_EVENT, handler)
  return () => window.removeEventListener(EDIT_EDGE_LABEL_EVENT, handler)
}

export function getDefaultNodeSize(shape: NodeShape): { width: number; height: number } {
  if (shape === 'frame') return { width: 420, height: 280 }
  if (shape === 'circle') return { width: 96, height: 96 }
  if (shape === 'diamond') return { width: 132, height: 96 }
  return { width: 160, height: 76 }
}

/**
 * Canonical factory for creating a styled canvas node (`canvasNode`, `frameNode`,
 * or `textNode`) from `CanvasToolDefaults`.
 */
export function buildStyledCanvasNode(params: {
  shape: NodeShape
  position: { x: number; y: number }
  size?: { width: number; height?: number }
  toolDefaults: CanvasToolDefaults
  selected?: boolean
  autoEdit?: boolean
  label?: string
}): CanvasNode {
  const { shape, position, size, toolDefaults, selected, autoEdit, label } = params
  const id = createCanvasNodeId(shape)
  if (autoEdit && shape !== 'frame') {
    markNodeForAutoEdit(id)
  }

  const isFrame = shape === 'frame'
  const isText = shape === 'text'
  const defaults = getDefaultNodeSize(shape)
  const width = size?.width ?? defaults.width
  const height = isText ? size?.height : (size?.height ?? defaults.height)
  const palette = NODE_COLORS[toolDefaults.color] || NODE_COLORS.default

  if (isText) {
    return {
      id,
      type: 'textNode',
      position,
      style: height ? { width, height } : { width },
      ...(selected ? { selected: true } : {}),
      data: {
        label: label ?? '',
        shape: 'text',
        color: toolDefaults.color,
        strokeColor: toolDefaults.color === 'default' ? 'var(--text-primary)' : palette.text,
        fontSize: toolDefaults.fontSize,
        textAlign: toolDefaults.textAlign,
        opacity: toolDefaults.opacity,
      },
    }
  }

  return {
    id,
    type: isFrame ? 'frameNode' : 'canvasNode',
    position,
    style: { width, height },
    ...(isFrame ? { zIndex: -10 } : {}),
    ...(selected ? { selected: true } : {}),
    data: {
      label: label ?? (isFrame ? 'Container' : ''),
      shape,
      color: isFrame && toolDefaults.color === 'default' ? 'teal' : toolDefaults.color,
      fillStyle: toolDefaults.fillStyle,
      borderStyle: isFrame ? 'dashed' : toolDefaults.borderStyle,
      strokeWidth: toolDefaults.strokeWidth,
      roughness: toolDefaults.roughness,
      roundness: toolDefaults.roundness,
      fontSize: toolDefaults.fontSize,
      textAlign: toolDefaults.textAlign,
      opacity: toolDefaults.opacity,
      seed: hashNodeSeed(id),
    },
  }
}

/** Clones selected (or explicit target) nodes + internal edges and deselects all prior elements. */
export function duplicateSelection(
  store: CanvasStoreAdapter,
  targetNodes?: CanvasNode[],
  offset = { x: 24, y: 24 }
): boolean {
  const nodesToClone = targetNodes ?? store.getNodes().filter((n) => n.selected)
  if (nodesToClone.length === 0) return false

  const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(
    nodesToClone,
    store.getEdges(),
    offset
  )
  store.setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...clonedNodes])
  if (clonedEdges.length > 0) {
    store.setEdges((eds) => [...eds.map((e) => ({ ...e, selected: false })), ...clonedEdges])
  }
  return true
}

/** Deletes unlocked target/selected nodes and edges while protecting locked nodes. */
export function deleteUnlockedSelection(
  store: CanvasStoreAdapter,
  targetNodes?: CanvasNode[],
  targetEdges?: CanvasEdge[]
): boolean {
  const nodes = targetNodes ?? store.getNodes().filter((n) => n.selected)
  const edges = targetEdges ?? store.getEdges().filter((e) => e.selected)
  const unlockedNodes = nodes.filter((n) => !n.data?.locked)
  if (unlockedNodes.length === 0 && edges.length === 0) return false

  store.deleteElements({
    nodes: unlockedNodes.map((n) => ({ id: n.id })),
    edges: edges.map((e) => ({ id: e.id })),
  })
  return true
}

export function selectAllElements(store: CanvasStoreAdapter): void {
  store.setNodes((nds) => nds.map((n) => (n.selected ? n : { ...n, selected: true })))
  store.setEdges((eds) => eds.map((e) => (e.selected ? e : { ...e, selected: true })))
}

export function clearSelection(store: CanvasStoreAdapter): boolean {
  const hasSelected =
    store.getNodes().some((n) => n.selected) || store.getEdges().some((e) => e.selected)
  if (!hasSelected) return false
  store.setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)))
  store.setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)))
  return true
}

export function reorderSelectionLayer(
  store: CanvasStoreAdapter,
  action: LayerOrderAction,
  targetIds?: Set<string>
): boolean {
  const selectedIds = targetIds ?? new Set(store.getNodes().filter((n) => n.selected).map((n) => n.id))
  if (selectedIds.size === 0) return false
  store.setNodes((nds) => reorderNodesLayer(nds, selectedIds, action))
  return true
}

export function fitFrameSelection(store: CanvasStoreAdapter, frameId: string): void {
  store.setNodes((nds) => fitFrameToEnclosedNodes(frameId, nds))
}

export function selectFrameContents(store: CanvasStoreAdapter, frame: CanvasNode): void {
  store.setNodes((nds) => {
    const enclosed = new Set(findEnclosedNodeIds(frame, nds))
    if (enclosed.size === 0) return nds
    return nds.map((n) => ({ ...n, selected: enclosed.has(n.id) }))
  })
}

export function nudgeSelection(store: CanvasStoreAdapter, dx: number, dy: number): boolean {
  const selectedIds = new Set(store.getNodes().filter((n) => n.selected).map((n) => n.id))
  if (selectedIds.size === 0) return false
  store.setNodes((nds) => nudgeSelectedNodes(nds, selectedIds, dx, dy))
  return true
}

const TOOL_HOTKEY_MAP: Record<string, CanvasTool> = {
  v: 'select',
  '1': 'select',
  h: 'hand',
  '0': 'hand',
  r: 'rectangle',
  '2': 'rectangle',
  d: 'diamond',
  '3': 'diamond',
  o: 'circle',
  '4': 'circle',
  p: 'pill',
  '5': 'pill',
  c: 'cylinder',
  '6': 'cylinder',
  x: 'hexagon',
  '7': 'hexagon',
  g: 'frame',
  '8': 'frame',
  a: 'arrow',
  '9': 'arrow',
  f: 'freehand',
  t: 'text',
  e: 'eraser',
}

export interface ShortcutEventLike {
  key: string
  code?: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  target: EventTarget | null
  preventDefault: () => void
}

export interface CanvasShortcutDeps {
  isReadOnly: boolean
  activeTool: CanvasTool
  isMac?: boolean
  store: CanvasStoreAdapter
  setTool: (tool: CanvasTool) => void
  toggleToolLocked: () => void
  toggleShortcuts: () => void
  closeShortcuts: () => void
  zoomIn: () => void
  zoomOut: () => void
  zoomToOne: () => void
  fitAll: () => void
  fitNodes: (nodes: CanvasNode[]) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  copySelection: () => void
  pasteClipboard: () => void
  autoLayout: () => void
  editNodeLabel?: (nodeId: string) => void
  editEdgeLabel?: (edgeId: string) => void
  isEditableTarget?: (target: EventTarget | null) => boolean
}

/**
 * Single deterministic keyboard command dispatcher for the canvas.
 * Returns `true` when the key event matched and executed a command.
 */
export function dispatchCanvasShortcut(
  e: ShortcutEventLike,
  deps: CanvasShortcutDeps
): boolean {
  const isEditable = deps.isEditableTarget ? deps.isEditableTarget(e.target) : isEditableEventTarget(e.target)
  if (isEditable) return false

  const isMac =
    deps.isMac ??
    (typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.userAgent))
  const isModifier = isMac ? e.metaKey : e.ctrlKey
  const hasAnyModifier = e.ctrlKey || e.metaKey || e.altKey
  const lowerKey = e.key.toLowerCase()

  if (e.key === '?' && !hasAnyModifier) {
    e.preventDefault()
    deps.toggleShortcuts()
    return true
  }

  if ((e.key === '+' || e.key === '=') && !hasAnyModifier) {
    e.preventDefault()
    deps.zoomIn()
    return true
  }

  if (e.key === '-' && !hasAnyModifier) {
    e.preventDefault()
    deps.zoomOut()
    return true
  }

  if (isModifier && e.key === '0') {
    e.preventDefault()
    deps.zoomToOne()
    return true
  }

  if (!isModifier && e.shiftKey && e.code === 'Digit1') {
    e.preventDefault()
    deps.fitAll()
    return true
  }

  if (!isModifier && e.shiftKey && e.code === 'Digit2') {
    e.preventDefault()
    const selected = deps.store.getNodes().filter((n) => n.selected)
    if (selected.length > 0) deps.fitNodes(selected)
    return true
  }

  if (e.key === 'Escape' && !hasAnyModifier) {
    deps.closeShortcuts()
    if (!deps.isReadOnly) {
      if (deps.activeTool === 'select') {
        clearSelection(deps.store)
      } else {
        deps.setTool('select')
      }
    }
    return true
  }

  if (deps.isReadOnly) return false

  if (isModifier && !e.shiftKey && lowerKey === 'z') {
    e.preventDefault()
    if (deps.canUndo) deps.undo()
    return true
  }

  if ((isModifier && e.shiftKey && lowerKey === 'z') || (isModifier && !e.shiftKey && lowerKey === 'y')) {
    e.preventDefault()
    if (deps.canRedo) deps.redo()
    return true
  }

  if (isModifier && lowerKey === 'a') {
    e.preventDefault()
    selectAllElements(deps.store)
    return true
  }

  if (isModifier && lowerKey === 'c') {
    deps.copySelection()
    return true
  }

  if (isModifier && lowerKey === 'x') {
    deps.copySelection()
    deleteUnlockedSelection(deps.store)
    return true
  }

  if (isModifier && lowerKey === 'v') {
    deps.pasteClipboard()
    return true
  }

  if (isModifier && lowerKey === 'd') {
    e.preventDefault()
    duplicateSelection(deps.store)
    return true
  }

  if (isModifier && e.shiftKey && lowerKey === 'l') {
    e.preventDefault()
    deps.autoLayout()
    return true
  }

  if (isModifier && (e.key === ']' || e.key === '}')) {
    e.preventDefault()
    reorderSelectionLayer(deps.store, e.shiftKey ? 'front' : 'forward')
    return true
  }

  if (isModifier && (e.key === '[' || e.key === '{')) {
    e.preventDefault()
    reorderSelectionLayer(deps.store, e.shiftKey ? 'back' : 'backward')
    return true
  }

  if (!hasAnyModifier && e.key === 'Enter') {
    const selectedNodes = deps.store.getNodes().filter((n) => n.selected)
    const selectedEdges = deps.store.getEdges().filter((edge) => edge.selected)
    if (
      selectedNodes.length === 1 &&
      selectedEdges.length === 0 &&
      selectedNodes[0].data?.shape !== 'freehand' &&
      !selectedNodes[0].data?.locked
    ) {
      e.preventDefault()
      ;(deps.editNodeLabel ?? requestEditNodeLabel)(selectedNodes[0].id)
      return true
    }
    if (selectedEdges.length === 1 && selectedNodes.length === 0) {
      e.preventDefault()
      ;(deps.editEdgeLabel ?? requestEditEdgeLabel)(selectedEdges[0].id)
      return true
    }
    return false
  }

  if (
    !hasAnyModifier &&
    (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
  ) {
    const selected = deps.store.getNodes().some((n) => n.selected)
    if (!selected) return false
    e.preventDefault()
    const step = e.shiftKey ? 15 : 1
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
    nudgeSelection(deps.store, dx, dy)
    return true
  }

  if (!hasAnyModifier && !e.shiftKey) {
    if (lowerKey === 'q') {
      deps.toggleToolLocked()
      return true
    }
    const nextTool = TOOL_HOTKEY_MAP[lowerKey]
    if (nextTool) {
      deps.setTool(nextTool)
      return true
    }
  }

  return false
}
