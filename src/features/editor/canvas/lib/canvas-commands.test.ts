import { describe, it, expect, vi } from 'vitest'
import { DEFAULT_TOOL_STYLE, type CanvasEdge, type CanvasNode } from '@/lib/canvas/types'
import { consumeNodeAutoEdit } from './canvas-helpers'
import {
  applyColorPatchToSelection,
  applyStylePatchToSelection,
  buildStyledCanvasNode,
  classifyCanvasSelection,
  deleteUnlockedSelection,
  dispatchCanvasShortcut,
  duplicateSelection,
  type CanvasShortcutDeps,
  type CanvasStoreAdapter,
} from './canvas-commands'

function createInMemoryStore(initialNodes: CanvasNode[], initialEdges: CanvasEdge[]) {
  let nodes = [...initialNodes]
  let edges = [...initialEdges]
  const deleteElements = vi.fn(
    (payload: { nodes?: Array<{ id: string }>; edges?: Array<{ id: string }> }) => {
      const delNodes = new Set((payload.nodes ?? []).map((n) => n.id))
      const delEdges = new Set((payload.edges ?? []).map((e) => e.id))
      nodes = nodes.filter((n) => !delNodes.has(n.id))
      edges = edges.filter((e) => !delEdges.has(e.id))
    }
  )

  const store: CanvasStoreAdapter = {
    getNodes: () => nodes,
    getEdges: () => edges,
    setNodes: (updater) => {
      nodes = updater(nodes)
    },
    setEdges: (updater) => {
      edges = updater(edges)
    },
    deleteElements,
  }

  return {
    store,
    getNodes: () => nodes,
    getEdges: () => edges,
    deleteElements,
  }
}

describe('canvas-commands', () => {
  it('buildStyledCanvasNode creates frame, text, and shape nodes consistently', () => {
    const frame = buildStyledCanvasNode({
      shape: 'frame',
      position: { x: 10, y: 20 },
      toolDefaults: DEFAULT_TOOL_STYLE,
    })
    expect(frame.type).toBe('frameNode')
    expect(frame.zIndex).toBe(-10)
    expect(frame.data.color).toBe('teal')
    expect(frame.data.borderStyle).toBe('dashed')
    expect(frame.style).toEqual({ width: 420, height: 280 })

    const text = buildStyledCanvasNode({
      shape: 'text',
      position: { x: 50, y: 60 },
      toolDefaults: DEFAULT_TOOL_STYLE,
      autoEdit: true,
    })
    expect(text.type).toBe('textNode')
    expect(text.data.strokeColor).toBe('var(--text-primary)')
    expect(consumeNodeAutoEdit(text.id)).toBe(true)

    const rect = buildStyledCanvasNode({
      shape: 'rectangle',
      position: { x: 100, y: 100 },
      toolDefaults: DEFAULT_TOOL_STYLE,
      selected: true,
    })
    expect(rect.type).toBe('canvasNode')
    expect(rect.selected).toBe(true)
    expect(typeof rect.data.seed).toBe('number')
  })

  it('duplicateSelection deselects existing nodes and edges while cloning internal edges', () => {
    const initialNodes: CanvasNode[] = [
      { id: 'n1', position: { x: 0, y: 0 }, selected: true, data: { label: 'A', shape: 'rectangle', color: 'default' } },
      { id: 'n2', position: { x: 200, y: 0 }, selected: true, data: { label: 'B', shape: 'cylinder', color: 'green' } },
    ]
    const initialEdges: CanvasEdge[] = [
      { id: 'e1', source: 'n1', target: 'n2', selected: true, data: { label: 'DB' } },
    ]
    const { store, getNodes, getEdges } = createInMemoryStore(initialNodes, initialEdges)

    expect(duplicateSelection(store)).toBe(true)
    expect(getNodes()).toHaveLength(4)
    expect(getNodes().slice(0, 2).every((n) => !n.selected)).toBe(true)
    expect(getNodes().slice(2).every((n) => n.selected)).toBe(true)

    expect(getEdges()).toHaveLength(2)
    expect(getEdges()[0].selected).toBe(false)
    expect(getEdges()[1].selected).toBe(false)
  })

  it('deleteUnlockedSelection skips locked nodes and deletes unlocked nodes + edges', () => {
    const initialNodes: CanvasNode[] = [
      { id: 'locked-1', position: { x: 0, y: 0 }, selected: true, data: { label: 'Locked', shape: 'rectangle', color: 'default', locked: true } },
      { id: 'free-1', position: { x: 100, y: 0 }, selected: true, data: { label: 'Free', shape: 'rectangle', color: 'default' } },
    ]
    const initialEdges: CanvasEdge[] = [{ id: 'e1', source: 'locked-1', target: 'free-1', selected: true }]
    const { store, getNodes, getEdges, deleteElements } = createInMemoryStore(initialNodes, initialEdges)

    expect(deleteUnlockedSelection(store)).toBe(true)
    expect(deleteElements).toHaveBeenCalledWith({
      nodes: [{ id: 'free-1' }],
      edges: [{ id: 'e1' }],
    })
    expect(getNodes().map((n) => n.id)).toEqual(['locked-1'])
    expect(getEdges()).toEqual([])
  })

  it('dispatchCanvasShortcut unifies Escape, tools, clipboard, nudge, and read-only guards', () => {
    const { store, getNodes, getEdges } = createInMemoryStore(
      [
        { id: 'n1', position: { x: 10, y: 20 }, selected: true, data: { label: 'Svc', shape: 'rectangle', color: 'default' } },
      ],
      []
    )

    const createDeps = (overrides: Partial<CanvasShortcutDeps> = {}): CanvasShortcutDeps => ({
      isReadOnly: false,
      activeTool: 'select',
      isMac: false,
      store,
      setTool: vi.fn(),
      toggleToolLocked: vi.fn(),
      toggleShortcuts: vi.fn(),
      closeShortcuts: vi.fn(),
      zoomIn: vi.fn(),
      zoomOut: vi.fn(),
      zoomToOne: vi.fn(),
      fitAll: vi.fn(),
      fitNodes: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      canUndo: true,
      canRedo: true,
      copySelection: vi.fn(),
      pasteClipboard: vi.fn(),
      autoLayout: vi.fn(),
      editNodeLabel: vi.fn(),
      editEdgeLabel: vi.fn(),
      isEditableTarget: () => false,
      ...overrides,
    })

    const fakeEvent = (
      key: string,
      opts: Partial<{ code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}
    ) => ({
      key,
      code: opts.code,
      ctrlKey: Boolean(opts.ctrlKey),
      metaKey: Boolean(opts.metaKey),
      shiftKey: Boolean(opts.shiftKey),
      altKey: Boolean(opts.altKey),
      target: {} as EventTarget,
      preventDefault: vi.fn(),
    })

    // Read-only permits zoom/help but blocks editing shortcuts
    const roDeps = createDeps({ isReadOnly: true })
    expect(dispatchCanvasShortcut(fakeEvent('+'), roDeps)).toBe(true)
    expect(roDeps.zoomIn).toHaveBeenCalledTimes(1)
    expect(dispatchCanvasShortcut(fakeEvent('r'), roDeps)).toBe(false)
    expect(roDeps.setTool).not.toHaveBeenCalled()

    // Escape from non-select tool returns to select and closes shortcuts
    const escToolDeps = createDeps({ activeTool: 'rectangle' })
    expect(dispatchCanvasShortcut(fakeEvent('Escape'), escToolDeps)).toBe(true)
    expect(escToolDeps.closeShortcuts).toHaveBeenCalledTimes(1)
    expect(escToolDeps.setTool).toHaveBeenCalledWith('select')
    expect(getNodes()[0].selected).toBe(true)

    // Escape while already on select clears selection
    const escClearDeps = createDeps({ activeTool: 'select' })
    expect(dispatchCanvasShortcut(fakeEvent('Escape'), escClearDeps)).toBe(true)
    expect(getNodes()[0].selected).toBe(false)
    expect(getEdges()).toEqual([])

    // Select all + Shift+ArrowRight nudges by 15
    const editDeps = createDeps()
    expect(dispatchCanvasShortcut(fakeEvent('a', { ctrlKey: true }), editDeps)).toBe(true)
    expect(getNodes()[0].selected).toBe(true)
    expect(dispatchCanvasShortcut(fakeEvent('ArrowRight', { shiftKey: true }), editDeps)).toBe(true)
    expect(getNodes()[0].position).toEqual({ x: 25, y: 20 })

    // Enter triggers inline label edit on single unlocked node
    expect(dispatchCanvasShortcut(fakeEvent('Enter'), editDeps)).toBe(true)
    expect(editDeps.editNodeLabel).toHaveBeenCalledWith('n1')

    // Tool hotkey switches tool
    expect(dispatchCanvasShortcut(fakeEvent('c'), editDeps)).toBe(true)
    expect(editDeps.setTool).toHaveBeenCalledWith('cylinder')

    // Editable targets suppress shortcuts
    const typingDeps = createDeps({ isEditableTarget: () => true })
    expect(dispatchCanvasShortcut(fakeEvent('r'), typingDeps)).toBe(false)
    expect(typingDeps.setTool).not.toHaveBeenCalled()
  })

  it('protects locked nodes from inspector color/style edits while allowing unlock and classifying selections', () => {
    const lockedNode: CanvasNode = {
      id: 'l1',
      type: 'canvasNode',
      position: { x: 0, y: 0 },
      selected: true,
      data: { label: 'Locked', shape: 'rectangle', color: 'default', locked: true },
    }
    const unlockedNode: CanvasNode = {
      id: 'u1',
      type: 'textNode',
      position: { x: 50, y: 50 },
      selected: true,
      data: { label: 'Note', shape: 'text', color: 'default' },
    }

    const colored = applyColorPatchToSelection([lockedNode, unlockedNode], 'blue')
    expect(colored[0].data.color).toBe('default')
    expect(colored[1].data.color).toBe('blue')
    expect(colored[1].data.strokeColor).toBe('#8ec8ff')

    const styled = applyStylePatchToSelection([lockedNode, unlockedNode], { opacity: 40 })
    expect(styled[0].data.opacity).toBeUndefined()
    expect(styled[1].data.opacity).toBe(40)

    const unlocked = applyStylePatchToSelection([lockedNode, unlockedNode], { locked: false })
    expect(unlocked[0].data.locked).toBe(false)

    expect(classifyCanvasSelection([unlockedNode], 0, 'select')).toMatchObject({
      isTextOnly: true,
      showShapeControls: false,
      showStrokeWidth: false,
      showTextControls: true,
    })
  })
})
