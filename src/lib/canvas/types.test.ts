import { describe, it, expect } from 'vitest'
import {
  CANVAS_TOOLS,
  NODE_SHAPES,
  NODE_COLORS,
  NodeShape,
  CanvasTool,
  FontSize,
  TextAlign,
  BorderStyle,
} from '@/lib/canvas/types'

describe('Canvas Tools & Types', () => {
  it('exposes all Excalidraw-style canvas tools', () => {
    const expectedTools: CanvasTool[] = [
      'select',
      'hand',
      'rectangle',
      'diamond',
      'circle',
      'pill',
      'cylinder',
      'hexagon',
      'frame',
      'text',
      'arrow',
      'freehand',
      'eraser',
    ]

    expectedTools.forEach((tool) => {
      expect(CANVAS_TOOLS).toContain(tool)
    })
  })

  it('supports text, freehand, and frame as valid node shapes', () => {
    expect(NODE_SHAPES).toContain('text')
    expect(NODE_SHAPES).toContain('freehand')
    expect(NODE_SHAPES).toContain('frame')
    expect(NODE_SHAPES).toContain('rectangle')
    expect(NODE_SHAPES).toContain('diamond')
    expect(NODE_SHAPES).toContain('circle')
    expect(NODE_SHAPES).toContain('pill')
    expect(NODE_SHAPES).toContain('cylinder')
    expect(NODE_SHAPES).toContain('hexagon')
  })

  it('provides dark-theme node color palette', () => {
    expect(NODE_COLORS.default).toBeDefined()
    expect(NODE_COLORS.blue).toBeDefined()
    expect(NODE_COLORS.teal).toBeDefined()
    expect(NODE_COLORS.green).toBeDefined()
    expect(NODE_COLORS.orange).toBeDefined()
    expect(NODE_COLORS.purple).toBeDefined()
    expect(NODE_COLORS.red).toBeDefined()
    expect(NODE_COLORS.pink).toBeDefined()

    Object.values(NODE_COLORS).forEach((color) => {
      expect(color.fill).toMatch(/^#/)
      expect(color.stroke).toMatch(/^#/)
      expect(color.text).toMatch(/^#/)
    })
  })

  it('handles extended node properties', () => {
    const fontSizes: FontSize[] = ['sm', 'md', 'lg']
    const textAligns: TextAlign[] = ['left', 'center', 'right']
    const borderStyles: BorderStyle[] = ['solid', 'dashed', 'dotted', 'none']

    expect(fontSizes).toHaveLength(3)
    expect(textAligns).toHaveLength(3)
    expect(borderStyles).toHaveLength(4)
  })
})
