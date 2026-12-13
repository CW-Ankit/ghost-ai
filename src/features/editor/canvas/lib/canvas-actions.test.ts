import { describe, it, expect } from 'vitest'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import {
  buildRoughShapePaths,
  buildSmoothFreehandPath,
  hashNodeSeed,
  simplifyFreehandPoints,
} from './rough-shape'
import {
  alignSelectedNodes,
  autoLayoutCanvasGraph,
  buildFreehandNodeFromPoints,
  cloneSelectionWithEdges,
  computeAlignmentGuides,
  distributeSelectedNodes,
  findElementsHitBySegment,
  findEnclosedNodeIds,
  findEnclosingFrame,
  findNodeAtFlowPosition,
  fitFrameToEnclosedNodes,
  getNodeZIndex,
  mapConnectorSettingToEdgeLineType,
  nudgeSelectedNodes,
  reorderNodesLayer,
  resolveDragScreenBounds,
  resolveOptimalHandles,
  reverseCanvasEdge,
} from './canvas-actions'

function makeNode(
  id: string,
  x: number,
  y: number,
  width = 100,
  height = 60,
  shape: CanvasNode['data']['shape'] = 'rectangle'
): CanvasNode {
  return {
    id,
    type: shape === 'frame' ? 'frameNode' : 'canvasNode',
    position: { x, y },
    style: { width, height },
    data: { label: id, shape, color: 'default' },
  }
}

describe('rough-shape & smooth freehand helpers', () => {
  it('produces deterministic seeds and SVG paths for shapes', () => {
    expect(hashNodeSeed('node-1')).toBe(hashNodeSeed('node-1'))
    expect(hashNodeSeed('node-1')).not.toBe(hashNodeSeed('node-2'))

    const rectPaths = buildRoughShapePaths({
      shape: 'rectangle',
      width: 160,
      height: 80,
      fillColor: '#171b22',
      strokeColor: '#00c8d4',
      fillStyle: 'hachure',
      roughness: 1,
      seed: 42,
    })
    expect(rectPaths.length).toBeGreaterThan(0)
    expect(rectPaths[0].d.length).toBeGreaterThan(5)
  })

  it('builds quadratic midpoint paths for multi-point freehand ink', () => {
    expect(buildSmoothFreehandPath([])).toBe('')
    expect(
      buildSmoothFreehandPath([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 0 },
      ])
    ).toContain('Q ')
  })
})

describe('canvas-actions layout & frame helpers', () => {
  it('aligns and distributes selected nodes', () => {
    const a = makeNode('a', 10, 10, 100, 50)
    const b = makeNode('b', 80, 60, 100, 50)
    const c = makeNode('c', 310, 20, 100, 50)

    const alignedLeft = alignSelectedNodes([a, b, c], new Set(['a', 'b', 'c']), 'left')
    expect(alignedLeft.map((n) => n.position.x)).toEqual([10, 10, 10])

    const distributed = distributeSelectedNodes([a, b, c], new Set(['a', 'b', 'c']), 'horizontal')
    expect(distributed.map((n) => n.position.x)).toEqual([10, 160, 310])
  })

  it('reorders layers front/back deterministically with zIndex and frame tier separation', () => {
    const frame = makeNode('frame', 0, 0, 400, 300, 'frame')
    const a = makeNode('a', 0, 0)
    const b = makeNode('b', 10, 10)
    const c = makeNode('c', 20, 20)

    const frontRes = reorderNodesLayer([frame, a, b, c], new Set(['a']), 'front')
    const byIdFront = new Map(frontRes.map((n) => [n.id, getNodeZIndex(n)]))
    expect(byIdFront.get('a')).toBeGreaterThan(byIdFront.get('c')!)
    expect(byIdFront.get('frame')).toBeLessThan(byIdFront.get('b')!)

    const backRes = reorderNodesLayer([frame, a, b, c], new Set(['c']), 'back')
    const byIdBack = new Map(backRes.map((n) => [n.id, getNodeZIndex(n)]))
    expect(byIdBack.get('c')).toBeLessThan(byIdBack.get('a')!)
    expect(byIdBack.get('c')).toBeGreaterThan(byIdBack.get('frame')!)
  })

  it('fits a frame snugly around its enclosed children', () => {
    const frame = makeNode('vpc', 0, 0, 600, 500, 'frame')
    const insideA = makeNode('api', 100, 120, 140, 60)
    const insideB = makeNode('db', 300, 200, 120, 70)
    const outside = makeNode('cdn', 800, 800, 120, 60)

    const updated = fitFrameToEnclosedNodes('vpc', [frame, insideA, insideB, outside], 30)
    const nextFrame = updated.find((n) => n.id === 'vpc')!
    expect(nextFrame.position).toEqual({ x: 70, y: 80 })
    expect(nextFrame.width).toBe(380)
    expect(nextFrame.height).toBe(220)
  })

  it('simplifies collinear freehand points while keeping endpoints', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 10, y: 0.2 },
      { x: 20, y: 0.1 },
      { x: 30, y: 0 },
      { x: 40, y: 25 },
    ]
    const simplified = simplifyFreehandPoints(pts, 1.5)
    expect(simplified.length).toBeLessThan(pts.length)
    expect(simplified[0]).toEqual({ x: 0, y: 0 })
    expect(simplified[simplified.length - 1]).toEqual({ x: 40, y: 25 })
  })

  it('finds enclosed child nodes inside an architecture frame', () => {
    const frame = makeNode('vpc', 0, 0, 400, 300, 'frame')
    const inside = makeNode('api', 50, 50, 120, 60)
    const outside = makeNode('cdn', 500, 50, 120, 60)

    expect(findEnclosedNodeIds(frame, [frame, inside, outside])).toEqual(['api'])
  })

  it('resolves optimal connector handles and reverses edge direction', () => {
    const left = makeNode('left', 0, 0, 100, 60)
    const right = makeNode('right', 300, 10, 100, 60)
    const below = makeNode('below', 10, 260, 100, 60)

    expect(resolveOptimalHandles(left, right)).toEqual({
      sourceHandle: 'right-source',
      targetHandle: 'left-target',
    })
    expect(resolveOptimalHandles(left, below)).toEqual({
      sourceHandle: 'bottom-source',
      targetHandle: 'top-target',
    })
    expect(mapConnectorSettingToEdgeLineType('bezier')).toBe('bezier')
    expect(mapConnectorSettingToEdgeLineType(undefined)).toBe('smooth')

    const edge: CanvasEdge = {
      id: 'e1',
      source: 'left',
      target: 'right',
      sourceHandle: 'right-source',
      targetHandle: 'left-target',
      data: { label: 'gRPC' },
    }
    expect(reverseCanvasEdge(edge)).toMatchObject({
      source: 'right',
      target: 'left',
      sourceHandle: 'left-source',
      targetHandle: 'right-target',
    })
  })

  it('clones selected nodes together with internal edges and remaps endpoints', () => {
    const a = makeNode('a', 10, 20)
    const b = makeNode('b', 210, 20)
    const nodeC = makeNode('c', 410, 20)
    const internalEdge: CanvasEdge = { id: 'e-ab', source: 'a', target: 'b', data: { label: 'RPC' } }
    const externalEdge: CanvasEdge = { id: 'e-bc', source: 'b', target: nodeC.id, data: { label: 'SQL' } }

    const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(
      [a, b],
      [internalEdge, externalEdge],
      { x: 30, y: 40 }
    )
    expect(clonedNodes).toHaveLength(2)
    expect(clonedNodes[0].id).not.toBe('a')
    expect(clonedNodes[0].position).toEqual({ x: 40, y: 60 })
    expect(clonedEdges).toHaveLength(1)
    expect(clonedEdges[0].source).toBe(clonedNodes[0].id)
    expect(clonedEdges[0].target).toBe(clonedNodes[1].id)
    expect(clonedEdges[0].data).toEqual({ label: 'RPC' })
  })

  it('nudges selected unlocked nodes while leaving locked nodes untouched', () => {
    const unlocked = makeNode('u', 100, 100)
    const locked: CanvasNode = {
      ...makeNode('l', 200, 200),
      data: { label: 'l', shape: 'rectangle', color: 'default', locked: true },
    }
    const nudged = nudgeSelectedNodes([unlocked, locked], new Set(['u', 'l']), 15, -15)
    expect(nudged[0].position).toEqual({ x: 115, y: 85 })
    expect(nudged[1].position).toEqual({ x: 200, y: 200 })
  })

  it('computes alignment snap guides and finds enclosing frame targets', () => {
    const frame = makeNode('frame', 0, 0, 500, 400, 'frame')
    const anchor = makeNode('anchor', 100, 100, 120, 60)
    const dragged = makeNode('drag', 103, 240, 120, 60)

    const result = computeAlignmentGuides(dragged, [frame, anchor, dragged], new Set(), 6)
    expect(result.snappedX).toBe(100)
    expect(result.verticalGuide?.x).toBe(100)

    const enclosedTarget = findEnclosingFrame(dragged, [frame, anchor, dragged])
    expect(enclosedTarget?.id).toBe('frame')
  })

  it('detects unlocked nodes and edges swept by an eraser segment', () => {
    const a = makeNode('a', 50, 50, 100, 60)
    const b = makeNode('b', 300, 50, 100, 60)
    const locked: CanvasNode = {
      ...makeNode('locked', 50, 200, 100, 60),
      data: { label: 'locked', shape: 'rectangle', color: 'default', locked: true },
    }
    const edge: CanvasEdge = { id: 'e1', source: 'a', target: 'b' }

    const hit = findElementsHitBySegment(
      { x: 0, y: 80 },
      { x: 240, y: 80 },
      [a, b, locked],
      [edge]
    )
    expect(hit.nodeIds).toEqual(['a'])
    expect(hit.edgeIds).toEqual(['e1'])
  })

  it('auto-layouts connected nodes into topological columns while leaving frames untouched', () => {
    const frame = makeNode('frame', -20, -20, 600, 400, 'frame')
    const client = makeNode('client', 400, 300)
    const api = makeNode('api', 50, 100)
    const db = makeNode('db', 100, 50)
    const edges: CanvasEdge[] = [
      { id: 'e1', source: 'client', target: 'api' },
      { id: 'e2', source: 'api', target: 'db' },
    ]

    const result = autoLayoutCanvasGraph([frame, client, api, db], edges)
    const byId = new Map(result.nodes.map((n) => [n.id, n]))
    expect(byId.get('frame')!.position).toEqual({ x: -20, y: -20 })
    expect(byId.get('client')!.position.x).toBeLessThan(byId.get('api')!.position.x)
    expect(byId.get('api')!.position.x).toBeLessThan(byId.get('db')!.position.x)
    expect(result.edges[0].sourceHandle).toBe('right-source')
    expect(result.edges[0].targetHandle).toBe('left-target')
  })

  it('builds freehand strokes, Shift-locked drag bounds, and flow hit-testing', () => {
    const bounds = resolveDragScreenBounds({
      start: { x: 100, y: 100 },
      current: { x: 160, y: 130 },
      shiftKey: true,
    })
    expect(bounds.width).toBe(60)
    expect(bounds.height).toBe(60)

    const freehand = buildFreehandNodeFromPoints(
      [
        { x: 10, y: 20 },
        { x: 40, y: 50 },
        { x: 70, y: 20 },
      ],
      {
        color: 'teal',
        fillStyle: 'solid',
        borderStyle: 'solid',
        strokeWidth: 2,
        roughness: 1,
        roundness: 'round',
        fontSize: 'md',
        textAlign: 'center',
        opacity: 100,
      }
    )
    expect(freehand?.type).toBe('freehandNode')
    expect(freehand?.data.strokeColor).toBe('#00c8d4')
    expect(freehand?.position).toEqual({ x: 10, y: 20 })

    const frame = makeNode('frame', 0, 0, 400, 300, 'frame')
    const box = makeNode('box', 40, 40, 100, 60)
    expect(findNodeAtFlowPosition([frame, box], { x: 60, y: 60 })?.id).toBe('box')
    expect(findNodeAtFlowPosition([frame, box], { x: 300, y: 250 })?.id).toBe('frame')
  })
})
