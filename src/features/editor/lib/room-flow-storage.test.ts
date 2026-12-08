import { describe, it, expect } from 'vitest'
import { LiveMap, LiveObject, type Lson, type LsonObject } from '@liveblocks/client'
import {
  clearRoomFlowDiffs,
  hydrateRoomFlow,
  isJsonValue,
  readRoomFlowSnapshot,
  reconcileRoomFlow,
  toJsonObject,
  type RoomStorageRoot,
} from './room-flow-storage'

function createMemoryStorage(initialFlow?: Lson): LiveObject<LsonObject> & RoomStorageRoot {
  const root = new LiveObject<LsonObject>(initialFlow !== undefined ? { flow: initialFlow } : {})
  return root as unknown as LiveObject<LsonObject> & RoomStorageRoot
}

function readNodeField(storage: RoomStorageRoot, nodeId: string, field: string): unknown {
  const flow = storage.get('flow') as LiveObject<{
    nodes: LiveMap<string, LiveObject<LsonObject>>
  }>
  return flow.get('nodes').get(nodeId)?.get(field)
}

function readNodeDataField(storage: RoomStorageRoot, nodeId: string, field: string): unknown {
  const data = readNodeField(storage, nodeId, 'data') as LiveObject<LsonObject> | undefined
  return data?.get(field)
}

describe('room-flow-storage', () => {
  it('filters non-JSON values including functions and non-finite numbers', () => {
    expect(isJsonValue('ok')).toBe(true)
    expect(isJsonValue(42)).toBe(true)
    expect(isJsonValue(Infinity)).toBe(false)
    expect(isJsonValue(Number.NaN)).toBe(false)
    expect(isJsonValue(() => {})).toBe(false)

    expect(
      toJsonObject({
        label: 'API Gateway',
        opacity: 80,
        badNumber: Number.POSITIVE_INFINITY,
        badFn: () => null,
        nested: { ok: true, undef: undefined },
      })
    ).toEqual({
      label: 'API Gateway',
      opacity: 80,
      nested: { ok: true },
    })
  })

  it('hydrates an uninitialized room preserving full layout and style fields', () => {
    const storage = createMemoryStorage()

    const applied = hydrateRoomFlow(storage, {
      nodes: [
        {
          id: 'n1',
          type: 'frameNode',
          position: { x: 100, y: 200 },
          style: { width: 420, height: 280 },
          zIndex: -10,
          width: 420,
          height: 280,
          data: {
            label: 'VPC',
            shape: 'frame',
            color: 'teal',
            fillStyle: 'hachure',
            roughness: 2,
            roundness: 'sharp',
            strokeWidth: 3,
            textAlign: 'left',
            seed: 99,
            opacity: 75,
          },
        },
      ],
      edges: [
        {
          id: 'e1',
          source: 'n1',
          target: 'n2',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'HTTPS', lineStyle: 'dashed', arrowType: 'dot' },
        },
      ],
    })

    expect(applied).toBe(true)
    expect(readNodeField(storage, 'n1', 'zIndex')).toBe(-10)
    expect(readNodeField(storage, 'n1', 'width')).toBe(420)
    expect(readNodeField(storage, 'n1', 'height')).toBe(280)
    expect(readNodeDataField(storage, 'n1', 'fillStyle')).toBe('hachure')
    expect(readNodeDataField(storage, 'n1', 'roughness')).toBe(2)
    expect(readNodeDataField(storage, 'n1', 'seed')).toBe(99)
    expect(readNodeDataField(storage, 'n1', 'opacity')).toBe(75)
  })

  it('refuses to clobber a non-empty room when onlyIfEmpty is set', () => {
    const storage = createMemoryStorage()
    hydrateRoomFlow(storage, {
      nodes: [{ id: 'collab-node', position: { x: 10, y: 20 }, data: { label: 'Existing' } }],
      edges: [],
    })

    const overwritten = hydrateRoomFlow(
      storage,
      {
        nodes: [{ id: 'stale-blob', position: { x: 0, y: 0 }, data: { label: 'Stale' } }],
        edges: [],
      },
      { onlyIfEmpty: true }
    )

    expect(overwritten).toBe(false)
    expect(readNodeDataField(storage, 'collab-node', 'label')).toBe('Existing')
    expect(readNodeField(storage, 'stale-blob', 'id')).toBeUndefined()
  })

  it('replaces existing room contents when onlyIfEmpty is false (template apply)', () => {
    const storage = createMemoryStorage()
    hydrateRoomFlow(storage, {
      nodes: [{ id: 'old', position: { x: 0, y: 0 }, data: { label: 'Old' } }],
      edges: [],
    })

    const replaced = hydrateRoomFlow(storage, {
      nodes: [{ id: 'tpl-1', position: { x: 50, y: 60 }, data: { label: 'Template' } }],
      edges: [],
    })

    expect(replaced).toBe(true)
    expect(readNodeField(storage, 'old', 'id')).toBeUndefined()
    expect(readNodeDataField(storage, 'tpl-1', 'label')).toBe('Template')
  })

  it('reconciles AI output while preserving collaborator edits, freehand nodes, and style fields', () => {
    const storage = createMemoryStorage()
    hydrateRoomFlow(storage, {
      nodes: [
        {
          id: 'api',
          position: { x: 0, y: 0 },
          data: {
            label: 'API',
            shape: 'rectangle',
            color: 'teal',
            fillStyle: 'solid',
            roughness: 1,
            opacity: 100,
          },
        },
        {
          id: 'legacy',
          position: { x: 200, y: 0 },
          data: { label: 'Legacy', shape: 'rectangle', color: 'default' },
        },
        {
          id: 'sketch-1',
          type: 'freehandNode',
          position: { x: 50, y: 50 },
          data: { label: '', shape: 'freehand', pathData: 'M 0 0 L 10 10' },
        },
        {
          id: 'collab-added',
          position: { x: 400, y: 100 },
          data: { label: 'Collaborator Cache', shape: 'cylinder', color: 'red' },
        },
      ],
      edges: [
        {
          id: 'e-old',
          source: 'api',
          target: 'legacy',
          data: { label: 'calls' },
        },
        {
          id: 'e-collab',
          source: 'api',
          target: 'collab-added',
          data: { label: 'reads' },
        },
      ],
    })

    // Collaborator moves `api` and changes its opacity after preSnapshot was captured
    const flow = storage.get('flow') as LiveObject<{
      nodes: LiveMap<string, LiveObject<LsonObject>>
    }>
    const apiNode = flow.get('nodes').get('api')!
    apiNode.set('position', { x: 999, y: 888 })
    ;(apiNode.get('data') as LiveObject<LsonObject>).set('opacity', 40)

    const preSnapshot = {
      nodes: [
        {
          id: 'api',
          type: 'canvasNode',
          position: { x: 0, y: 0 },
          data: {
            label: 'API',
            shape: 'rectangle',
            color: 'teal',
            fillStyle: 'solid',
            roughness: 1,
            opacity: 100,
          },
        },
        {
          id: 'legacy',
          type: 'canvasNode',
          position: { x: 200, y: 0 },
          data: { label: 'Legacy', shape: 'rectangle', color: 'default' },
        },
      ],
      edges: [{ id: 'e-old', source: 'api', target: 'legacy', data: { label: 'calls' } }],
    }

    const ok = reconcileRoomFlow(
      storage,
      {
        nodes: [
          {
            id: 'api',
            position: { x: 0, y: 0 }, // unchanged from preSnapshot -> collaborator move preserved
            data: {
              label: 'API Gateway', // changed by AI
              shape: 'rectangle',
              color: 'teal',
              fillStyle: 'hachure', // extended style field changed by AI
              roughness: 1,
              opacity: 100, // unchanged from preSnapshot -> collaborator opacity 40 preserved
              diff: 'modified',
            },
          },
          {
            id: 'db',
            position: { x: 300, y: 200 },
            data: { label: 'Postgres', shape: 'cylinder', color: 'green', diff: 'added' },
          },
        ],
        edges: [
          {
            id: 'e-new',
            source: 'api',
            target: 'db',
            data: { label: 'writes', lineStyle: 'solid', arrowType: 'arrow' },
          },
        ],
      },
      preSnapshot
    )

    expect(ok).toBe(true)
    expect(readNodeField(storage, 'api', 'position')).toEqual({ x: 999, y: 888 })
    expect(readNodeDataField(storage, 'api', 'label')).toBe('API Gateway')
    expect(readNodeDataField(storage, 'api', 'fillStyle')).toBe('hachure')
    expect(readNodeDataField(storage, 'api', 'opacity')).toBe(40)
    expect(readNodeDataField(storage, 'api', 'diff')).toBe('modified')

    // Removed legacy node, kept freehand & collaborator additions, added new db node
    expect(readNodeField(storage, 'legacy', 'id')).toBeUndefined()
    expect(readNodeField(storage, 'sketch-1', 'id')).toBe('sketch-1')
    expect(readNodeField(storage, 'collab-added', 'id')).toBe('collab-added')
    expect(readNodeDataField(storage, 'db', 'diff')).toBe('added')

    clearRoomFlowDiffs(storage)
    expect(readNodeDataField(storage, 'api', 'diff')).toBeNull()
    expect(readNodeDataField(storage, 'db', 'diff')).toBeNull()
  })

  it('aborts cleanly if existing storage flow is malformed', () => {
    const malformed = createMemoryStorage('not-a-live-object')
    expect(hydrateRoomFlow(malformed, { nodes: [], edges: [] })).toBe(false)
    expect(reconcileRoomFlow(malformed, { nodes: [], edges: [] }, { nodes: [], edges: [] })).toBe(
      false
    )
  })

  it('reads Map and plain-object storage snapshots', () => {
    const mapSnapshot = readRoomFlowSnapshot({
      flow: {
        nodes: new Map([['n1', { id: 'n1', position: { x: 1, y: 2 }, data: { label: 'A' } }]]),
        edges: new Map([['e1', { id: 'e1', source: 'n1', target: 'n2', data: {} }]]),
      },
    })
    expect(mapSnapshot.nodes).toHaveLength(1)
    expect(mapSnapshot.edges).toHaveLength(1)

    const emptySnapshot = readRoomFlowSnapshot({})
    expect(emptySnapshot).toEqual({ nodes: [], edges: [] })
  })

  it('clears edge markerEnd in Liveblocks storage when AI sets arrowType to none', () => {
    const storage = createMemoryStorage()
    hydrateRoomFlow(storage, {
      nodes: [
        { id: 'a', position: { x: 0, y: 0 }, data: { label: 'A' } },
        { id: 'b', position: { x: 200, y: 0 }, data: { label: 'B' } },
      ],
      edges: [
        {
          id: 'e1',
          source: 'a',
          target: 'b',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Link', arrowType: 'arrow' },
        },
      ],
    })

    reconcileRoomFlow(
      storage,
      {
        nodes: [
          { id: 'a', position: { x: 0, y: 0 }, data: { label: 'A' } },
          { id: 'b', position: { x: 200, y: 0 }, data: { label: 'B' } },
        ],
        edges: [
          {
            id: 'e1',
            source: 'a',
            target: 'b',
            markerEnd: undefined,
            data: { label: 'Link', arrowType: 'none' },
          },
        ],
      },
      {
        nodes: [
          { id: 'a', position: { x: 0, y: 0 }, data: { label: 'A' } },
          { id: 'b', position: { x: 200, y: 0 }, data: { label: 'B' } },
        ],
        edges: [
          {
            id: 'e1',
            source: 'a',
            target: 'b',
            markerEnd: { type: 'arrowclosed' },
            data: { label: 'Link', arrowType: 'arrow' },
          },
        ],
      }
    )

    const flow = storage.get('flow') as LiveObject<{
      edges: LiveMap<string, LiveObject<LsonObject>>
    }>
    const edgeObj = flow.get('edges').get('e1')!
    expect(edgeObj.get('markerEnd')).toBeUndefined()
    expect((edgeObj.get('data') as LiveObject<LsonObject>).get('arrowType')).toBe('none')
  })
})
