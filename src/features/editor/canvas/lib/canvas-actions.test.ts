import { describe, it, expect } from 'vitest'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import { buildRoughShapePaths, buildSmoothFreehandPath, hashNodeSeed } from './rough-shape'
import {
  alignSelectedNodes,
  distributeSelectedNodes,
  findEnclosedNodeIds,
  mapConnectorSettingToEdgeLineType,
  reorderNodesLayer,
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

  it('reorders layers front/back cleanly', () => {
    const a = makeNode('a', 0, 0)
    const b = makeNode('b', 10, 10)
    const c = makeNode('c', 20, 20)

    expect(reorderNodesLayer([a, b, c], new Set(['a']), 'front').map((n) => n.id)).toEqual([
      'b',
      'c',
      'a',
    ])
    expect(reorderNodesLayer([a, b, c], new Set(['c']), 'back').map((n) => n.id)).toEqual([
      'c',
      'a',
      'b',
    ])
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
})
