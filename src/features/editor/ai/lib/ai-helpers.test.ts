import { describe, it, expect } from 'vitest'
import {
  buildAiHistoryPayload,
  computeArchitectureDiffs,
  enrichPromptWithAttachments,
  prepareGraphForAi,
  resolveAiDefaults,
  shouldRefitViewportAfterAi,
} from './ai-helpers'

describe('AI Architecture Diffs', () => {
  const existing = [
    { id: 'node-1', data: { label: 'Web Server' } },
    { id: 'node-2', data: { label: 'Database' } },
  ]

  it('identifies newly added nodes with diff="added"', () => {
    const incoming = [
      { id: 'node-1', data: { label: 'Web Server' } },
      { id: 'node-2', data: { label: 'Database' } },
      { id: 'node-3', data: { label: 'Redis Cache' } },
    ]

    const diffed = computeArchitectureDiffs(existing, incoming)
    expect(diffed[0].data.diff).toBeNull()
    expect(diffed[1].data.diff).toBeNull()
    expect(diffed[2].data.diff).toBe('added')
  })

  it('identifies modified node labels with diff="modified"', () => {
    const incoming = [
      { id: 'node-1', data: { label: 'API Gateway (Renamed)' } },
      { id: 'node-2', data: { label: 'Database' } },
    ]

    const diffed = computeArchitectureDiffs(existing, incoming)
    expect(diffed[0].data.diff).toBe('modified')
    expect(diffed[1].data.diff).toBeNull()
  })

  it('marks all nodes as "added" when existing nodes list is empty', () => {
    const incoming = [
      { id: 'n1', data: { label: 'Service A' } },
      { id: 'n2', data: { label: 'Service B' } },
    ]

    const diffed = computeArchitectureDiffs([], incoming)
    expect(diffed[0].data.diff).toBe('added')
    expect(diffed[1].data.diff).toBe('added')
  })

  it('handles empty incoming nodes without error', () => {
    const diffed = computeArchitectureDiffs(existing, [])
    expect(diffed).toEqual([])
  })

  it('detects style and coordinate changes as modified', () => {
    const prev = [
      {
        id: 'n1',
        position: { x: 100, y: 100 },
        data: { label: 'API', color: 'blue', shape: 'pill' },
      },
    ]
    const next = [
      {
        id: 'n1',
        position: { x: 100, y: 100 },
        data: { label: 'API', color: 'teal', shape: 'pill' },
      },
    ]
    expect(computeArchitectureDiffs(prev, next)[0].data.diff).toBe('modified')
  })

  it('prepares lean AI graph payloads with selection IDs and stripped freehand ink', () => {
    const prepared = prepareGraphForAi(
      [
        {
          id: 'api',
          type: 'canvasNode',
          selected: true,
          position: { x: 10, y: 20 },
          measured: { width: 180, height: 84 },
          data: { label: 'API', shape: 'rectangle', color: 'blue', seed: 123, diff: 'added' },
        },
        {
          id: 'ink-1',
          type: 'freehandNode',
          position: { x: 0, y: 0 },
          data: { label: '', shape: 'freehand', pathData: 'M 0 0 L 100 100' },
        },
      ],
      [{ id: 'e1', source: 'api', target: 'db', selected: true, data: { label: 'SQL' } }]
    )

    expect(prepared.selectedNodeIds).toEqual(['api'])
    expect(prepared.selectedEdgeIds).toEqual(['e1'])
    expect(prepared.nodes[0].width).toBe(180)
    expect(prepared.nodes[0].height).toBe(84)
    expect(prepared.nodes[0].data.seed).toBeUndefined()
    expect(prepared.nodes[0].data.diff).toBeUndefined()
    expect(prepared.nodes[1].data.pathData).toBeUndefined()
  })

  it('does not falsely flag unchanged nodes when default style properties are implicit', () => {
    const manualNode = [
      {
        id: 'n1',
        position: { x: 100, y: 100 },
        data: {
          label: 'API',
          color: 'blue',
          shape: 'rectangle',
          fillStyle: 'solid',
          borderStyle: 'solid',
          roughness: 1,
          roundness: 'round',
          fontSize: 'md',
          textAlign: 'center',
          strokeWidth: 2,
          opacity: 100,
          locked: false,
        },
      },
    ]
    const aiNode = [
      {
        id: 'n1',
        position: { x: 100, y: 100 },
        data: { label: 'API', color: 'blue', shape: 'rectangle' },
      },
    ]
    expect(computeArchitectureDiffs(manualNode, aiNode)[0].data.diff).toBeNull()
  })

  it('refits viewport only when topology expands or layout changes', () => {
    expect(
      shouldRefitViewportAfterAi({
        previousNodeCount: 4,
        nextNodeCount: 4,
        steps: [{ tool: 'update_nodes', status: 'done' }],
      })
    ).toBe(false)

    expect(
      shouldRefitViewportAfterAi({
        previousNodeCount: 4,
        nextNodeCount: 3,
        steps: [{ tool: 'remove_nodes', status: 'done' }],
      })
    ).toBe(false)

    expect(
      shouldRefitViewportAfterAi({
        previousNodeCount: 4,
        nextNodeCount: 4,
        steps: [{ tool: 'auto_layout', status: 'done' }],
      })
    ).toBe(true)
  })

  it('normalizes decimal opacity against percentage opacity and resolves AI session defaults', () => {
    const prev = [{ id: 'n1', data: { label: 'API', opacity: 50 } }]
    const next = [{ id: 'n1', data: { label: 'API', opacity: 0.5 } }]
    expect(computeArchitectureDiffs(prev, next)[0].data.diff).toBeNull()

    expect(resolveAiDefaults({ aiModel: 'ministral-8b', aiDetailLevel: 'concise' })).toEqual({
      modelKey: 'ministral-8b-latest',
      modelName: 'Ministral 8B',
      effort: 'Low',
    })
    expect(resolveAiDefaults()).toEqual({
      modelKey: 'ministral-14b-latest',
      modelName: 'Ministral 14B',
      effort: 'Medium',
    })

    expect(enrichPromptWithAttachments('Design API', ['brief.md'], { 'brief.md': 'Use gRPC' })).toBe(
      'Design API\n\nATTACHED CONTEXT:\n[brief.md]\nUse gRPC'
    )
    expect(
      buildAiHistoryPayload([
        { sender: 'user', content: 'hi' },
        { sender: 'assistant', content: 'err', isError: true },
        { sender: 'assistant', content: 'hello' },
      ])
    ).toEqual([
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
    ])
  })
})
