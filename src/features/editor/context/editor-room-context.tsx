'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { shallow, useMutation as useLiveblocksMutation, useStorage } from '@liveblocks/react'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '@/convex/_generated/api'
import { useCanvasAutosave, type SaveStatus } from '@/features/editor/canvas/hooks/use-canvas-autosave'
import {
  clearRoomFlowDiffs,
  EMPTY_ROOM_FLOW_SNAPSHOT,
  hydrateRoomFlow,
  readRoomFlowSnapshot,
  reconcileRoomFlow,
  type RoomFlowEdgeInput,
  type RoomFlowNodeInput,
  type RoomFlowPreSnapshot,
  type RoomFlowSnapshot,
  type RoomStorageRoot,
} from '@/features/editor/lib/room-flow-storage'

export type EditorRoomProject = NonNullable<FunctionReturnType<typeof api.projects.getByRoomId>>

export interface EditorRoomContextValue {
  project: EditorRoomProject | null
  projectId: string | undefined
  roomId: string
  isReadOnly: boolean
  isStorageLoaded: boolean
  nodeCount: number
  edgeCount: number
  getCanvasSnapshot: () => RoomFlowSnapshot
  saveStatus: SaveStatus
  lastSavedAt: Date | null
  triggerSave: () => Promise<boolean>
  hydrateRoom: (
    graph: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
    options?: { onlyIfEmpty?: boolean }
  ) => boolean
  applyAiArchitecture: (
    generated: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
    preSnapshot: RoomFlowPreSnapshot
  ) => boolean
  clearAiDiffs: () => void
}

const EditorRoomReadOnlyContext = createContext<boolean>(false)

const EditorRoomContext = createContext<EditorRoomContextValue>({
  project: null,
  projectId: undefined,
  roomId: '',
  isReadOnly: false,
  isStorageLoaded: false,
  nodeCount: 0,
  edgeCount: 0,
  getCanvasSnapshot: () => EMPTY_ROOM_FLOW_SNAPSHOT,
  saveStatus: 'idle',
  lastSavedAt: null,
  triggerSave: async () => false,
  hydrateRoom: () => false,
  applyAiArchitecture: () => false,
  clearAiDiffs: () => {},
})

interface StorageMetaState {
  isStorageLoaded: boolean
  nodeCount: number
  edgeCount: number
  saveStatus: SaveStatus
  lastSavedAt: Date | null
}

interface EditorRoomStorageBridgeProps {
  projectId: string
  roomId: string
  enabled: boolean
  snapshotRef: React.MutableRefObject<RoomFlowSnapshot>
  saveNowRef: React.MutableRefObject<() => Promise<boolean>>
  onMetaChange: (meta: StorageMetaState) => void
}

/**
 * Isolates the volatile Liveblocks `useStorage` subscription and autosave loop
 * in a headless leaf so dragging/editing never re-renders `EditorRoomProvider`
 * or unrelated editor subtrees.
 */
function EditorRoomStorageBridge({
  projectId,
  roomId,
  enabled,
  snapshotRef,
  saveNowRef,
  onMetaChange,
}: EditorRoomStorageBridgeProps) {
  const storedSnapshot = useStorage(readRoomFlowSnapshot, shallow)
  const isStorageLoaded = storedSnapshot !== null && storedSnapshot !== undefined
  const canvasSnapshot = storedSnapshot ?? EMPTY_ROOM_FLOW_SNAPSHOT

  useEffect(() => {
    snapshotRef.current = canvasSnapshot
  }, [snapshotRef, canvasSnapshot])

  const { saveStatus, lastSavedAt, saveNow } = useCanvasAutosave({
    projectId,
    roomId,
    nodes: isStorageLoaded ? canvasSnapshot.nodes : null,
    edges: isStorageLoaded ? canvasSnapshot.edges : null,
    debounceMs: 2500,
    enabled,
  })

  useEffect(() => {
    saveNowRef.current = saveNow
  }, [saveNowRef, saveNow])

  const nodeCount = canvasSnapshot.nodes.length
  const edgeCount = canvasSnapshot.edges.length

  useEffect(() => {
    onMetaChange({
      isStorageLoaded,
      nodeCount,
      edgeCount,
      saveStatus,
      lastSavedAt,
    })
  }, [isStorageLoaded, nodeCount, edgeCount, saveStatus, lastSavedAt, onMetaChange])

  return null
}

interface EditorRoomProviderProps {
  project: EditorRoomProject
  roomId: string
  children: React.ReactNode
}

/**
 * Owns the shared room state behind one seam: single project access doc,
 * Liveblocks `flow` CRDT snapshot/mutations, and debounced/manual autosave.
 */
export function EditorRoomProvider({ project, roomId, children }: EditorRoomProviderProps) {
  const projectId = project._id as string
  const isReadOnly = Boolean(project.isReadOnly)

  const snapshotRef = useRef<RoomFlowSnapshot>(EMPTY_ROOM_FLOW_SNAPSHOT)
  const saveNowRef = useRef<() => Promise<boolean>>(async () => false)

  const [meta, setMeta] = useState<StorageMetaState>({
    isStorageLoaded: false,
    nodeCount: 0,
    edgeCount: 0,
    saveStatus: 'idle',
    lastSavedAt: null,
  })

  const handleMetaChange = useCallback((next: StorageMetaState) => {
    setMeta((prev) =>
      prev.isStorageLoaded === next.isStorageLoaded &&
      prev.nodeCount === next.nodeCount &&
      prev.edgeCount === next.edgeCount &&
      prev.saveStatus === next.saveStatus &&
      prev.lastSavedAt === next.lastSavedAt
        ? prev
        : next
    )
  }, [])

  const getCanvasSnapshot = useCallback(() => snapshotRef.current, [])
  const triggerSave = useCallback(() => saveNowRef.current(), [])

  const hydrateRoomMutation = useLiveblocksMutation(
    (
      { storage },
      payload: {
        graph: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] }
        options?: { onlyIfEmpty?: boolean }
      }
    ) => hydrateRoomFlow(storage as unknown as RoomStorageRoot, payload.graph, payload.options),
    []
  )

  const reconcileAiMutation = useLiveblocksMutation(
    (
      { storage },
      payload: {
        generated: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] }
        preSnapshot: RoomFlowPreSnapshot
      }
    ) =>
      reconcileRoomFlow(
        storage as unknown as RoomStorageRoot,
        payload.generated,
        payload.preSnapshot
      ),
    []
  )

  const clearAiDiffsMutation = useLiveblocksMutation(({ storage }) => {
    clearRoomFlowDiffs(storage as unknown as RoomStorageRoot)
  }, [])

  const hydrateRoom = useCallback(
    (
      graph: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
      options?: { onlyIfEmpty?: boolean }
    ) => hydrateRoomMutation({ graph, options }),
    [hydrateRoomMutation]
  )

  const applyAiArchitecture = useCallback(
    (
      generated: { nodes: RoomFlowNodeInput[]; edges: RoomFlowEdgeInput[] },
      preSnapshot: RoomFlowPreSnapshot
    ) => reconcileAiMutation({ generated, preSnapshot }),
    [reconcileAiMutation]
  )

  const clearAiDiffs = useCallback(() => {
    clearAiDiffsMutation()
  }, [clearAiDiffsMutation])

  const value = useMemo<EditorRoomContextValue>(
    () => ({
      project,
      projectId,
      roomId,
      isReadOnly,
      isStorageLoaded: meta.isStorageLoaded,
      nodeCount: meta.nodeCount,
      edgeCount: meta.edgeCount,
      getCanvasSnapshot,
      saveStatus: meta.saveStatus,
      lastSavedAt: meta.lastSavedAt,
      triggerSave,
      hydrateRoom,
      applyAiArchitecture,
      clearAiDiffs,
    }),
    [
      project,
      projectId,
      roomId,
      isReadOnly,
      meta,
      getCanvasSnapshot,
      triggerSave,
      hydrateRoom,
      applyAiArchitecture,
      clearAiDiffs,
    ]
  )

  return (
    <EditorRoomReadOnlyContext.Provider value={isReadOnly}>
      <EditorRoomContext.Provider value={value}>
        <EditorRoomStorageBridge
          projectId={projectId}
          roomId={roomId}
          enabled={!isReadOnly}
          snapshotRef={snapshotRef}
          saveNowRef={saveNowRef}
          onMetaChange={handleMetaChange}
        />
        {children}
      </EditorRoomContext.Provider>
    </EditorRoomReadOnlyContext.Provider>
  )
}

export function useEditorRoom(): EditorRoomContextValue {
  return useContext(EditorRoomContext)
}

export function useEditorRoomReadOnly(): boolean {
  return useContext(EditorRoomReadOnlyContext)
}
