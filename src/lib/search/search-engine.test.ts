import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  damerauLevenshtein,
  extractTopTags,
  parseSearchQuery,
  searchCanvasNodes,
  searchProjects,
  searchQuickActions,
  searchTemplates,
  selectProjectCollection,
  type SearchableProject,
} from './search-engine'
import { createRoomId } from '@/lib/utils'
import { validateTemplatePayload, type CanvasTemplate } from '@/lib/templates'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'

function loadTemplatesForTest(): CanvasTemplate[] {
  const dir = path.resolve(process.cwd(), 'templates')
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => validateTemplatePayload(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f))
}

const SAMPLE_PROJECTS: SearchableProject[] = [
  {
    _id: 'p1',
    name: 'E-Commerce Microservices',
    roomId: 'ecommerce-123',
    status: 'REVIEW',
    tags: ['kafka', 'payments'],
    isPinned: true,
    updatedAt: 1000,
    canvasSnapshot: {
      nodes: [
        { id: 'n1', label: 'API Gateway', shape: 'diamond', color: 'blue', x: 0, y: 0 },
        { id: 'n2', label: 'Redis Cache', shape: 'cylinder', color: 'red', x: 100, y: 0 },
        { id: 'n3', label: 'Order Postgres', shape: 'cylinder', color: 'green', x: 200, y: 0 },
      ],
      edges: [{ source: 'n1', target: 'n2', label: 'Rate Limit' }],
    },
  },
  {
    _id: 'p2',
    name: 'AI Agent Pipeline',
    roomId: 'ai-agent-999',
    status: 'DRAFT',
    tags: ['llm', 'rag'],
    isPinned: false,
    updatedAt: 2000,
    canvasSnapshot: {
      nodes: [
        { id: 'n1', label: 'Ghost AI Orchestrator', shape: 'pill', color: 'purple', x: 0, y: 0 },
        { id: 'n2', label: 'Vector Store', shape: 'cylinder', color: 'green', x: 120, y: 0 },
      ],
      edges: [],
    },
  },
]

describe('Frontend Search Engine', () => {
  it('parses inline filter operators and free-text terms', () => {
    const parsed = parseSearchQuery('status:review color:purple shape:cylinder #kafka redis')
    expect(parsed.status).toBe('REVIEW')
    expect(parsed.colors).toEqual(['purple'])
    expect(parsed.shapes).toEqual(['cylinder'])
    expect(parsed.tags).toEqual(['kafka'])
    expect(parsed.terms).toEqual(['redis'])
  })

  it('computes bounded Damerau-Levenshtein distance for typos and transpositions', () => {
    expect(damerauLevenshtein('kafka', 'kafak')).toBe(1)
    expect(damerauLevenshtein('redis', 'redsi')).toBe(1)
    expect(damerauLevenshtein('ecommerce', 'ecomerce')).toBe(1)
  })

  it('ranks projects across names, tags, and deep canvas nodes with typo tolerance', () => {
    const byName = searchProjects(SAMPLE_PROJECTS, parseSearchQuery('ecomerce'))
    expect(byName).toHaveLength(1)
    expect(byName[0].project._id).toBe('p1')

    const byNode = searchProjects(SAMPLE_PROJECTS, parseSearchQuery('redsi'))
    expect(byNode).toHaveLength(1)
    expect(byNode[0].project._id).toBe('p1')
    expect(byNode[0].matchHint).toContain('Redis Cache')

    const byColorAndStatus = searchProjects(
      SAMPLE_PROJECTS,
      parseSearchQuery('status:review color:green')
    )
    expect(byColorAndStatus).toHaveLength(1)
    expect(byColorAndStatus[0].project._id).toBe('p1')
  })

  it('searches live canvas nodes by label, shape, color, and connected edge', () => {
    const nodes: CanvasNode[] = [
      {
        id: 'gw',
        type: 'canvasNode',
        position: { x: 0, y: 0 },
        data: { label: 'Edge Gateway', shape: 'diamond', color: 'blue' },
      },
      {
        id: 'db',
        type: 'canvasNode',
        position: { x: 100, y: 100 },
        data: { label: 'Primary Postgres', shape: 'cylinder', color: 'green' },
      },
    ]
    const edges: CanvasEdge[] = [
      { id: 'e1', source: 'gw', target: 'db', data: { label: 'SQL Pool' } },
    ]

    const nodeHits = searchCanvasNodes(nodes, edges, parseSearchQuery('color:green postgrs'))
    expect(nodeHits).toHaveLength(1)
    expect(nodeHits[0].node.id).toBe('db')

    const edgeHits = searchCanvasNodes(nodes, edges, parseSearchQuery('sql pool'))
    expect(edgeHits.map((r) => r.node.id)).toEqual(['gw', 'db'])
  })

  it('searches starter templates, quick actions, and extracts top tags', () => {
    const templates = loadTemplatesForTest()
    const tplHits = searchTemplates(templates, parseSearchQuery('kafka'))
    expect(tplHits.length).toBeGreaterThan(0)

    const tagHits = searchTemplates(templates, parseSearchQuery('#rag'))
    expect(tagHits.some((h) => h.template.slug === 'rag-ai-agent-platform')).toBe(true)

    const actionHits = searchQuickActions(
      [
        {
          id: 'new',
          label: 'New Blueprint',
          description: 'Create a fresh architecture canvas',
          keywords: ['create', 'project'],
        },
      ],
      parseSearchQuery('create')
    )
    expect(actionHits).toHaveLength(1)

    expect(extractTopTags(SAMPLE_PROJECTS)).toEqual(['kafka', 'llm', 'payments', 'rag'])
  })

  it('selects and sorts project collections consistently with pinned-first and operator filtering', () => {
    const sorted = selectProjectCollection(SAMPLE_PROJECTS, { sortBy: 'name-asc', pinFirst: true })
    // p1 is pinned so it stays first even though 'AI Agent Pipeline' sorts alphabetically earlier
    expect(sorted.map((p) => p._id)).toEqual(['p1', 'p2'])

    const unpinnedOrder = selectProjectCollection(SAMPLE_PROJECTS, {
      sortBy: 'name-asc',
      pinFirst: false,
    })
    expect(unpinnedOrder.map((p) => p._id)).toEqual(['p2', 'p1'])

    const byTagAndOperator = selectProjectCollection(SAMPLE_PROJECTS, {
      searchQuery: 'status:draft #rag',
      sortBy: 'recent',
    })
    expect(byTagAndOperator.map((p) => p._id)).toEqual(['p2'])
  })

  it('generates canonical room-prefixed URL-safe roomIds', () => {
    expect(createRoomId('Payment Gateway v2!')).toMatch(/^room-payment-gateway-v2-[a-z0-9-]+$/)
    expect(createRoomId()).toMatch(/^room-[a-z0-9-]+$/)
  })
})
