import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { NODE_SHAPES, NODE_COLORS } from '@/types/canvas'
import {
  findOverlappingNodes,
  validateTemplatePayload,
  type CanvasTemplate,
} from '@/lib/templates'

const TEMPLATES_DIR = path.resolve(process.cwd(), 'templates')

function loadAllTemplateFiles(): Array<{ fileName: string; template: CanvasTemplate }> {
  const files = fs
    .readdirSync(TEMPLATES_DIR)
    .filter((file) => file.endsWith('.json'))
    .sort()

  return files.map((fileName) => {
    const raw = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, fileName), 'utf8'))
    return {
      fileName,
      template: validateTemplatePayload(raw, fileName),
    }
  })
}

describe('System Design Template Files', () => {
  const loadedTemplates = loadAllTemplateFiles()

  it('provides high-quality template files covering diverse use cases and categories', () => {
    expect(loadedTemplates.length).toBeGreaterThanOrEqual(12)

    const slugs = new Set(loadedTemplates.map((item) => item.template.slug))
    expect(slugs.size).toBe(loadedTemplates.length)

    const categories = new Set(loadedTemplates.map((item) => item.template.category))
    expect(categories.size).toBeGreaterThanOrEqual(6)
  })

  loadedTemplates.forEach(({ fileName, template }) => {
    describe(`Template: ${template.name} (${fileName})`, () => {
      it('has complete metadata, useCase, complexity, and tags', () => {
        expect(template.id).toBe(template.slug)
        expect(template.name.length).toBeGreaterThan(2)
        expect(template.description.length).toBeGreaterThan(20)
        expect(template.useCase.length).toBeGreaterThan(15)
        expect(template.category.length).toBeGreaterThan(1)
        expect(template.tags.length).toBeGreaterThanOrEqual(3)
        expect(['starter', 'intermediate', 'advanced']).toContain(template.complexity)
      })

      it('has well-structured nodes and edges with zero isolated nodes', () => {
        expect(template.nodes.length).toBeGreaterThanOrEqual(8)
        expect(template.edges.length).toBeGreaterThanOrEqual(8)

        const connectedIds = new Set<string>()
        for (const edge of template.edges) {
          connectedIds.add(edge.source)
          connectedIds.add(edge.target)
        }
        for (const node of template.nodes) {
          expect(connectedIds.has(node.id)).toBe(true)
        }
      })

      it('uses valid shapes, colors, and non-overlapping node bounding boxes', () => {
        const validColors = Object.keys(NODE_COLORS)
        for (const node of template.nodes) {
          expect(NODE_SHAPES).toContain(node.data.shape)
          expect(validColors).toContain(node.data.color)
        }

        expect(findOverlappingNodes(template.nodes)).toEqual([])
      })

      it('all edges connect valid node ids without duplicates', () => {
        const nodeIds = new Set(template.nodes.map((n) => n.id))
        const edgeIds = new Set<string>()

        for (const edge of template.edges) {
          expect(nodeIds.has(edge.source)).toBe(true)
          expect(nodeIds.has(edge.target)).toBe(true)
          expect(edgeIds.has(edge.id)).toBe(false)
          edgeIds.add(edge.id)
        }
      })
    })
  })
})
