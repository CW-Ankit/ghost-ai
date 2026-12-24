import { describe, expect, it } from 'vitest'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import { buildMermaidDiagram } from './canvas-export'

function makeNode(
  id: string,
  shape: CanvasNode['data']['shape'],
  label: string,
  x: number,
  y: number,
  width = 160,
  height = 70
): CanvasNode {
  return {
    id,
    type: shape === 'frame' ? 'frameNode' : shape === 'freehand' ? 'freehandNode' : 'canvasNode',
    position: { x, y },
    width,
    height,
    data: { label, shape, color: 'default' },
  }
}

describe('buildMermaidDiagram', () => {
  it('handles empty canvases gracefully', () => {
    expect(buildMermaidDiagram([], [])).toBe('flowchart LR\n  empty["Empty canvas"]')
  })

  it('maps shapes, subgraphs, and edge styles while skipping freehand strokes', () => {
    const nodes: CanvasNode[] = [
      makeNode('frame-1', 'frame', 'Core Backend', 0, 0, 500, 300),
      makeNode('api-gw', 'hexagon', 'API Gateway', 40, 60),
      makeNode('svc-1', 'pill', 'Auth "Service"', 240, 60),
      makeNode('db-1', 'cylinder', 'Users DB', 240, 180),
      makeNode('dec-1', 'diamond', 'Valid?', 600, 60),
      makeNode('evt-1', 'circle', 'Webhook', 600, 180),
      makeNode('scribble', 'freehand', '', 10, 10),
    ]
    const edges: CanvasEdge[] = [
      {
        id: 'e1',
        source: 'api-gw',
        target: 'svc-1',
        data: { label: 'HTTPS /auth', lineStyle: 'solid', arrowType: 'arrow' },
      },
      {
        id: 'e2',
        source: 'svc-1',
        target: 'db-1',
        data: { label: 'SQL', lineStyle: 'dashed', arrowType: 'both' },
      },
      {
        id: 'e3',
        source: 'dec-1',
        target: 'evt-1',
        data: { arrowType: 'none' },
      },
    ]

    const mermaid = buildMermaidDiagram(nodes, edges)
    expect(mermaid).toContain('flowchart LR')
    expect(mermaid).toContain('subgraph frame_1["Core Backend"]')
    expect(mermaid).toContain('api_gw{{"API Gateway"}}')
    expect(mermaid).toContain('svc_1(["Auth #quot;Service#quot;"])')
    expect(mermaid).toContain('db_1[("Users DB")]')
    expect(mermaid).toContain('dec_1{"Valid?"}')
    expect(mermaid).toContain('evt_1(("Webhook"))')
    expect(mermaid).not.toContain('scribble')
    expect(mermaid).toContain('api_gw -->|"HTTPS /auth"| svc_1')
    expect(mermaid).toContain('svc_1 <-.->|"SQL"| db_1')
    expect(mermaid).toContain('dec_1 --- evt_1')
  })

  it('sanitizes numeric-leading and colliding IDs safely', () => {
    const nodes: CanvasNode[] = [
      makeNode('1-node', 'rectangle', 'First', 0, 0),
      makeNode('1/node', 'rectangle', 'Second', 200, 0),
    ]
    const mermaid = buildMermaidDiagram(nodes, [])
    expect(mermaid).toContain('n_1_node["First"]')
    expect(mermaid).toContain('n_1_node_2["Second"]')
  })
})
