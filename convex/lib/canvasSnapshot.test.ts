import { describe, it, expect } from 'vitest'
import { toCanvasSnapshot } from './canvasSnapshot'

describe('toCanvasSnapshot', () => {
  it('sanitizes untrusted nodes and edges using canonical shape and color defaults', () => {
    const result = toCanvasSnapshot(
      [
        {
          id: 'n1',
          position: { x: 120, y: Number.POSITIVE_INFINITY },
          data: { label: 'Gateway', shape: 'diamond' },
        },
        {
          id: '',
          position: { x: 0, y: 0 },
          data: { label: 'Invalid empty id' },
        },
        null,
      ],
      [
        { source: 'n1', target: 'n2', data: { label: 'HTTPS' } },
        { source: 'n1', target: '', data: { label: 'Missing target' } },
      ]
    )

    expect(result).toEqual({
      nodes: [
        {
          id: 'n1',
          x: 120,
          y: 0,
          shape: 'diamond',
          color: 'default',
          label: 'Gateway',
        },
      ],
      edges: [{ source: 'n1', target: 'n2', label: 'HTTPS' }],
    })
  })
})
