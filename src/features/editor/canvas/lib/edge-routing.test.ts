import { describe, expect, it } from 'vitest'
import { Position } from '@xyflow/react'
import {
  buildRoundedOrthogonalSvgPath,
  computeGraphEdgeRoutes,
  computeGraphEdgeRoutingPlans,
  resolveRoutedEdgeGeometry,
  simplifyOrthogonalPoints,
  type RoutedEdgeInput,
} from './edge-routing'
import type { GraphNodeLike } from '@/convex/lib/canvasGraph'

describe('Mathematical Edge Routing Engine', () => {
  it('separates multiple edges leaving the same flat rectangle port without crossing', () => {
    const nodes: GraphNodeLike[] = [
      { id: 'src', position: { x: 100, y: 200 }, width: 160, height: 80, data: { shape: 'rectangle' } },
      { id: 'top-tgt', position: { x: 420, y: 80 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'bot-tgt', position: { x: 420, y: 320 }, width: 160, height: 76, data: { shape: 'rectangle' } },
    ]
    const edges: RoutedEdgeInput[] = [
      {
        id: 'e-top',
        source: 'src',
        target: 'top-tgt',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
      },
      {
        id: 'e-bot',
        source: 'src',
        target: 'bot-tgt',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
      },
    ]

    const plans = computeGraphEdgeRoutingPlans(nodes, edges)
    const topPlan = plans.get('e-top')!
    const botPlan = plans.get('e-bot')!

    // Top target exits higher (negative Y offset) than bottom target (positive Y offset)
    expect(topPlan.sourcePortOffset).toBeLessThan(0)
    expect(botPlan.sourcePortOffset).toBeGreaterThan(0)
    expect(topPlan.sourcePortOffset).toBe(-botPlan.sourcePortOffset)
  })

  it('keeps vertex-tip ports centered (0 offset) on diamond and circle nodes', () => {
    const nodes: GraphNodeLike[] = [
      { id: 'router', position: { x: 100, y: 200 }, width: 132, height: 96, data: { shape: 'diamond' } },
      { id: 'a', position: { x: 380, y: 80 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'b', position: { x: 380, y: 320 }, width: 160, height: 76, data: { shape: 'rectangle' } },
    ]
    const edges: RoutedEdgeInput[] = [
      { id: 'e1', source: 'router', target: 'a', sourceHandle: 'right-source', targetHandle: 'left-target' },
      { id: 'e2', source: 'router', target: 'b', sourceHandle: 'right-source', targetHandle: 'left-target' },
    ]

    const plans = computeGraphEdgeRoutingPlans(nodes, edges)
    expect(plans.get('e1')?.sourcePortOffset).toBe(0)
    expect(plans.get('e2')?.sourcePortOffset).toBe(0)
  })

  it('de-conflicts vertical orthogonal bends into distinct X channels when corridors overlap', () => {
    const nodes: GraphNodeLike[] = [
      { id: 's1', position: { x: 100, y: 100 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 's2', position: { x: 100, y: 260 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 't1', position: { x: 420, y: 100 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 't2', position: { x: 420, y: 260 }, width: 160, height: 76, data: { shape: 'rectangle' } },
    ]
    const edges: RoutedEdgeInput[] = [
      {
        id: 'cross-down',
        source: 's1',
        target: 't2',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { label: 'traces', lineType: 'smooth' },
      },
      {
        id: 'cross-up',
        source: 's2',
        target: 't1',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { label: 'chunks', lineType: 'smooth' },
      },
    ]

    const routes = computeGraphEdgeRoutes(nodes, edges)
    const rDown = routes.get('cross-down')!
    const rUp = routes.get('cross-up')!

    // Extract middle bend X coordinates — must not share the same vertical X channel
    const bendXDown = rDown.points[1].x
    const bendXUp = rUp.points[1].x
    expect(Math.abs(bendXDown - bendXUp)).toBeGreaterThanOrEqual(18)

    // Placed labels must not collide
    const lb1 = rDown.labelBox!
    const lb2 = rUp.labelBox!
    const overlapX = lb1.x < lb2.x + lb2.width && lb2.x < lb1.x + lb1.width
    const overlapY = lb1.y < lb2.y + lb2.height && lb2.y < lb1.y + lb1.height
    expect(overlapX && overlapY).toBe(false)
  })

  it('detours orthogonal edges cleanly around an intermediate blocking node', () => {
    const nodes: GraphNodeLike[] = [
      { id: 'left', position: { x: 100, y: 160 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'blocker', position: { x: 360, y: 150 }, width: 160, height: 96, data: { shape: 'rectangle' } },
      { id: 'right', position: { x: 640, y: 160 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      // Enclosing background frame must NOT be treated as an obstacle
      { id: 'bg-frame', position: { x: 60, y: 60 }, width: 800, height: 320, data: { shape: 'frame' } },
    ]
    const edges: RoutedEdgeInput[] = [
      {
        id: 'skip',
        source: 'left',
        target: 'right',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { label: 'skip connection', lineType: 'smooth' },
      },
    ]

    const route = computeGraphEdgeRoutes(nodes, edges).get('skip')!
    // Must bypass above or below blocker box (y=150..246) instead of cutting straight at y=198
    expect(route.points.length).toBeGreaterThan(2)
    const minY = Math.min(...route.points.map((p) => p.y))
    const maxY = Math.max(...route.points.map((p) => p.y))
    expect(minY < 150 || maxY > 246).toBe(true)
  })

  it('separates bidirectional Bezier edges onto opposite curved arcs', () => {
    const nodes: GraphNodeLike[] = [
      { id: 'a', position: { x: 100, y: 200 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'b', position: { x: 420, y: 200 }, width: 160, height: 76, data: { shape: 'rectangle' } },
    ]
    const edges: RoutedEdgeInput[] = [
      {
        id: 'ab',
        source: 'a',
        target: 'b',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { label: 'request', lineType: 'bezier' },
      },
      {
        id: 'ba',
        source: 'b',
        target: 'a',
        sourceHandle: 'left-source',
        targetHandle: 'right-target',
        data: { label: 'response', lineType: 'bezier' },
      },
    ]

    const routes = computeGraphEdgeRoutes(nodes, edges)
    const rAb = routes.get('ab')!
    const rBa = routes.get('ba')!

    expect(rAb.path).not.toBe(rBa.path)
    expect(Math.abs(rAb.labelY - rBa.labelY)).toBeGreaterThanOrEqual(20)
  })

  it('simplifies collinear points and builds valid rounded SVG corner paths', () => {
    const pts = simplifyOrthogonalPoints([
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
    ])
    expect(pts).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
    ])

    const smoothPath = buildRoundedOrthogonalSvgPath(pts, 12)
    expect(smoothPath).toContain('Q 100 0')

    const stepPath = buildRoundedOrthogonalSvgPath(pts, 0)
    expect(stepPath).toBe('M 0 0 L 100 0 L 100 80')

    const single = resolveRoutedEdgeGeometry({
      id: 'solo',
      lineType: 'smooth',
      sourceX: 10,
      sourceY: 20,
      sourcePosition: Position.Right,
      targetX: 210,
      targetY: 20,
      targetPosition: Position.Left,
    })
    expect(single.path).toBe('M 10 20 L 210 20')
  })

  it('caches resolvedGeometry on plans and keeps shared obstacle/label references', () => {
    const nodes: GraphNodeLike[] = [
      { id: 'a', position: { x: 0, y: 0 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'b', position: { x: 300, y: 0 }, width: 160, height: 76, data: { shape: 'rectangle' } },
      { id: 'c', position: { x: 600, y: 0 }, width: 160, height: 76, data: { shape: 'rectangle' } },
    ]
    const edges: RoutedEdgeInput[] = [
      {
        id: 'ab',
        source: 'a',
        target: 'b',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { label: 'first', lineType: 'smooth' },
      },
      {
        id: 'bc',
        source: 'b',
        target: 'c',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        data: { lineType: 'smooth' },
      },
    ]

    const plans = computeGraphEdgeRoutingPlans(nodes, edges)
    const ab = plans.get('ab')!
    const bc = plans.get('bc')!

    // Shared obstacle and occupied label arrays prevent O(E*N) and O(E^2) copies
    expect(ab.obstacles).toBe(bc.obstacles)
    expect(ab.occupiedLabels).toBe(bc.occupiedLabels)
    expect(ab.occupiedLabelCount).toBe(0)
    expect(bc.occupiedLabelCount).toBe(1)

    // Precomputed single-pass geometry matches computeGraphEdgeRoutes
    expect(ab.resolvedGeometry).toBeDefined()
    expect(bc.resolvedGeometry).toBeDefined()
    const routes = computeGraphEdgeRoutes(nodes, edges)
    expect(routes.get('ab')?.path).toBe(ab.resolvedGeometry?.path)
    expect(routes.get('bc')?.path).toBe(bc.resolvedGeometry?.path)
  })
})
