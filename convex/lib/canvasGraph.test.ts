import { describe, expect, it } from 'vitest'
import {
  AI_DEFAULT_NODE_SIZES,
  UI_DEFAULT_NODE_SIZES,
  alignNodes,
  computeLayeredLayout,
  deoverlapArchitectureNodes,
  distributeNodes,
  findEnclosedChildIds,
  fitFrameAroundNodeIds,
  getNodeBox,
  getNodeZIndex,
  normalizeOpacity,
  reorderNodesTiered,
  resolveOptimalHandles,
  resolvePaletteStrokeColor,
  resolveStrokeColor,
  type GraphEdgeLike,
  type GraphNodeLike,
} from './canvasGraph'

describe('canvasGraph shared domain & geometry engine', () => {
  it('normalizes decimal and percentage opacities and resolves palette colors consistently', () => {
    expect(normalizeOpacity(0.5)).toBe(50)
    expect(normalizeOpacity(0.01)).toBe(10)
    expect(normalizeOpacity(85)).toBe(85)
    expect(normalizeOpacity(150)).toBe(100)
    expect(normalizeOpacity('invalid')).toBeNull()

    expect(resolvePaletteStrokeColor('default', 'text')).toBe('var(--text-primary)')
    expect(resolvePaletteStrokeColor('default', 'edge')).toBe('var(--border-subtle)')
    expect(resolvePaletteStrokeColor('default', 'node')).toBe('#2c4260')
    expect(resolveStrokeColor('blue', 'node')).toBe('#52A8FF')
    expect(resolveStrokeColor('#ff00aa', 'edge')).toBe('#ff00aa')
    expect(resolveStrokeColor('javascript:alert(1)', 'edge')).toBeNull()
  })

  it('computes node boxes, optimal handles, and frame enclosure/fitting', () => {
    const frame: GraphNodeLike = {
      id: 'vpc',
      position: { x: 0, y: 0 },
      style: { width: 500, height: 400 },
      data: { shape: 'frame', color: 'teal' },
    }
    const api = {
      id: 'api',
      position: { x: 80, y: 100 },
      data: { shape: 'rectangle', color: 'blue' },
    }
    const db = {
      id: 'db',
      position: { x: 320, y: 100 },
      data: { shape: 'cylinder', color: 'green' },
    }
    const outside = {
      id: 'cdn',
      position: { x: 900, y: 900 },
      data: { shape: 'hexagon', color: 'purple' },
    }

    expect(getNodeBox(api, AI_DEFAULT_NODE_SIZES)).toEqual({
      x: 80,
      y: 100,
      width: 150,
      height: 70,
    })
    expect(getNodeBox(api, UI_DEFAULT_NODE_SIZES)).toEqual({
      x: 80,
      y: 100,
      width: 160,
      height: 76,
    })

    expect(resolveOptimalHandles(api, db, UI_DEFAULT_NODE_SIZES)).toEqual({
      sourceHandle: 'right-source',
      targetHandle: 'left-target',
    })

    const children = findEnclosedChildIds(frame, [frame, api, db, outside], AI_DEFAULT_NODE_SIZES)
    expect(children).toEqual(['api', 'db'])

    const fitted = fitFrameAroundNodeIds(frame, new Set(children), [frame, api, db, outside], {
      padding: 30,
      topExtra: 10,
      sizeMap: AI_DEFAULT_NODE_SIZES,
    })
    expect(fitted.position).toEqual({ x: 50, y: 60 })
    expect(fitted.width).toBe(450)
    expect(fitted.height).toBe(140)
  })

  it('aligns, distributes, deoverlaps, and reorders tiered layers without frame bleed', () => {
    const nodes = [
      { id: 'f1', position: { x: 0, y: 0 }, style: { zIndex: 99 }, data: { shape: 'frame' } },
      { id: 'n1', position: { x: 10, y: 10 }, data: { shape: 'rectangle' } },
      { id: 'n2', position: { x: 15, y: 15 }, data: { shape: 'rectangle' } },
      { id: 'n3', position: { x: 310, y: 40 }, data: { shape: 'rectangle' } },
    ]

    const aligned = alignNodes(nodes, new Set(['n1', 'n2', 'n3']), 'top', UI_DEFAULT_NODE_SIZES)
    expect(aligned.filter((n) => n.id !== 'f1').map((n) => n.position?.y)).toEqual([10, 10, 10])

    const dist = distributeNodes(
      [
        { id: 'a', position: { x: 0, y: 0 }, style: { width: 100, height: 50 }, data: {} },
        { id: 'b', position: { x: 50, y: 0 }, style: { width: 100, height: 50 }, data: {} },
        { id: 'c', position: { x: 300, y: 0 }, style: { width: 100, height: 50 }, data: {} },
      ],
      new Set(['a', 'b', 'c']),
      'horizontal',
      UI_DEFAULT_NODE_SIZES
    )
    expect(dist.map((n) => n.position?.x)).toEqual([0, 150, 300])

    const deoverlapped = deoverlapArchitectureNodes(nodes, AI_DEFAULT_NODE_SIZES)
    expect(deoverlapped[1].position).not.toEqual(deoverlapped[2].position)

    const tiered = reorderNodesTiered(nodes, new Set(['n1']), 'front')
    const zById = new Map(tiered.map((n) => [n.id, getNodeZIndex(n)]))
    expect(zById.get('f1')!).toBeLessThan(0)
    expect(zById.get('n1')!).toBeGreaterThan(zById.get('n3')!)
    const frameOut = tiered.find((n) => n.id === 'f1')!
    expect('zIndex' in ((frameOut.style as Record<string, unknown>) ?? {})).toBe(false)
  })

  it('computes topological LR layout with cycle settling and automatic frame re-fitting', () => {
    const nodes: GraphNodeLike[] = [
      {
        id: 'frame-core',
        position: { x: 40, y: 40 },
        style: { width: 700, height: 500 },
        data: { shape: 'frame' },
      },
      { id: 'a', position: { x: 100, y: 100 }, data: { shape: 'rectangle' } },
      { id: 'b', position: { x: 100, y: 120 }, data: { shape: 'rectangle' } },
      { id: 'c', position: { x: 100, y: 140 }, data: { shape: 'rectangle' } },
    ]
    const edges: GraphEdgeLike[] = [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'b', target: 'c' },
      { id: 'e3', source: 'c', target: 'b' }, // cycle settled cleanly in trailing layer
    ]

    const laidOut = computeLayeredLayout(nodes, edges, {
      direction: 'LR',
      anchorMode: 'candidates',
      sizeMap: UI_DEFAULT_NODE_SIZES,
    })

    const posById = new Map(laidOut.nodes.map((n) => [n.id, n.position!]))
    expect(posById.get('a')!.x!).toBeLessThan(posById.get('b')!.x!)
    expect(laidOut.edges[0].sourceHandle).toBe('right-source')
    expect(laidOut.edges[0].targetHandle).toBe('left-target')

    const frame = laidOut.nodes.find((n) => n.id === 'frame-core')!
    expect(frame.position!.x!).toBeLessThanOrEqual(posById.get('a')!.x!)
    expect(frame.position!.x! + frame.width!).toBeGreaterThanOrEqual(posById.get('c')!.x!)
  })
})
