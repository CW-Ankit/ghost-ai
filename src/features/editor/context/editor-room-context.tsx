'use client'

import React, { createContext, useCallback, useContext, useMemo } from 'react'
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
  canvasSnapshot: RoomFlowSnapshot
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

const EditorRoomContext = createContext<EditorRoomContextValue>({
  project: null,
  projectId: undefined,
  roomId: '',
  isReadOnly: false,
  isStorageLoaded: false,
  nodeCount: 0,
  edgeCount: 0,
  canvasSnapshot: EMPTY_ROOM_FLOW_SNAPSHOT,
  saveStatus: 'idle',
  lastSavedAt: null,
  triggerSave: async () => false,
  hydrateRoom: () => false,
  applyAiArchitecture: () => false,
  clearAiDiffs: () => {},
})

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

  const storedSnapshot = useStorage(readRoomFlowSnapshot, shallow)
  const isStorageLoaded = storedSnapshot !== null && storedSnapshot !== undefined
  const canvasSnapshot = storedSnapshot ?? EMPTY_ROOM_FLOW_SNAPSHOT

  const { saveStatus, lastSavedAt, saveNow } = useCanvasAutosave({
    projectId,
    roomId,
    nodes: isStorageLoaded ? canvasSnapshot.nodes : null,
    edges: isStorageLoaded ? canvasSnapshot.edges : null,
    debounceMs: 2500,
    enabled: !isReadOnly,
  })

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
      isStorageLoaded,
      nodeCount: canvasSnapshot.nodes.length,
      edgeCount: canvasSnapshot.edges.length,
      canvasSnapshot,
      saveStatus,
      lastSavedAt,
      triggerSave: saveNow,
      hydrateRoom,
      applyAiArchitecture,
      clearAiDiffs,
    }),
    [
      project,
      projectId,
      roomId,
      isReadOnly,
      isStorageLoaded,
      canvasSnapshot,
      saveStatus,
      lastSavedAt,
      saveNow,
      hydrateRoom,
      applyAiArchitecture,
      clearAiDiffs,
    ]
  )

  return <EditorRoomContext.Provider value={value}>{children}</EditorRoomContext.Provider>
}

export function useEditorRoom(): EditorRoomContextValue {
  return useContext(EditorRoomContext)
}
