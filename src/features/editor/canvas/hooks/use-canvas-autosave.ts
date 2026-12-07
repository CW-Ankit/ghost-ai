'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'
import { getCanvasFingerprint } from '@/features/editor/canvas/lib/canvas-helpers'
import { CanvasNode, CanvasEdge } from '@/lib/canvas/types'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'unsaved' | 'error'

export interface AutosavePreviewSnapshot {
  nodes: Array<{
    id: string
    x: number
    y: number
    shape: string
    color: string
    label?: string
  }>
  edges: Array<{
    source: string
    target: string
    label?: string
  }>
}

/** Projects live React Flow nodes/edges into the compact Convex dashboard preview shape. */
export function buildAutosavePreviewSnapshot(
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): AutosavePreviewSnapshot {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      x: n.position?.x ?? 0,
      y: n.position?.y ?? 0,
      shape: typeof n.data?.shape === 'string' && n.data.shape ? n.data.shape : 'rectangle',
      color: typeof n.data?.color === 'string' && n.data.color ? n.data.color : 'default',
      label: typeof n.data?.label === 'string' ? n.data.label : undefined,
    })),
    edges: edges.map((e) => ({
      source: e.source,
      target: e.target,
      label: typeof e.data?.label === 'string' ? e.data.label : undefined,
    })),
  }
}

/** Serializes async save tasks so overlapping manual/autosaves always complete in request order. */
export function createSerializedSaveQueue() {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    enqueue(run: () => Promise<boolean>): Promise<boolean> {
      const queued = tail.then(run, run)
      tail = queued.catch(() => false)
      return queued
    },
  }
}

interface UseCanvasAutosaveProps {
  projectId?: string
  roomId?: string
  nodes: CanvasNode[] | null
  edges: CanvasEdge[] | null
  debounceMs?: number
  enabled?: boolean
}

export function useCanvasAutosave({
  projectId,
  roomId,
  nodes,
  edges,
  debounceMs = 2500,
  enabled = true,
}: UseCanvasAutosaveProps) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)

  const saveCanvasMutation = useMutation(api.projects.saveCanvas)

  const lastSavedFingerprint = useRef<string>('')
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const isInitialMount = useRef(true)
  const saveQueueRef = useRef(createSerializedSaveQueue())

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!enabled || !projectId || !nodes || !edges) return false

    // Snapshot the payload at request time; the queued run uses exactly this.
    const nodesSnapshot = nodes
    const edgesSnapshot = edges
    const currentFingerprint = getCanvasFingerprint(nodesSnapshot, edgesSnapshot)

    const run = async (): Promise<boolean> => {
      try {
        setSaveStatus('saving')

        // 1. Upload serialized canvas JSON to Vercel Blob via Next.js API route
        const response = await fetch('/api/canvas/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            roomId: roomId || '',
            nodes: nodesSnapshot,
            edges: edgesSnapshot,
          }),
        })

        if (!response.ok) {
          throw new Error(`Failed to upload canvas to blob storage: ${response.statusText}`)
        }

        const { blobUrl } = await response.json()

        // 2. Prepare lightweight snapshot for dashboard preview
        const snapshot = buildAutosavePreviewSnapshot(nodesSnapshot, edgesSnapshot)

        // 3. Store blob URL and metadata in Convex
        await saveCanvasMutation({
          projectId: projectId as Id<'projects'>,
          canvasJsonPath: blobUrl || '',
          nodeCount: nodesSnapshot.length,
          edgeCount: edgesSnapshot.length,
          snapshot,
        })

        lastSavedFingerprint.current = currentFingerprint
        setSaveStatus('saved')
        setLastSavedAt(new Date())
        return true
      } catch (error) {
        console.error('Canvas autosave failed:', error)
        setSaveStatus('error')
        return false
      }
    }

    return saveQueueRef.current.enqueue(run)
  }, [enabled, projectId, roomId, nodes, edges, saveCanvasMutation])

  useEffect(() => {
    // Skip before initialization, when disabled, or when nodes aren't loaded yet
    if (!enabled || !projectId || !nodes || !edges) return

    const currentFingerprint = getCanvasFingerprint(nodes, edges)

    // Initial mount setup
    if (isInitialMount.current) {
      isInitialMount.current = false
      lastSavedFingerprint.current = currentFingerprint
      if (nodes.length > 0) {
        queueMicrotask(() => {
          setSaveStatus('saved')
          setLastSavedAt(new Date())
        })
      }
      return
    }

    // If no changes compared to last saved state, don't trigger autosave
    if (currentFingerprint === lastSavedFingerprint.current) {
      return
    }

    setSaveStatus('unsaved')

    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    timerRef.current = setTimeout(() => {
      saveNow()
    }, debounceMs)

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [enabled, nodes, edges, projectId, debounceMs, saveNow])

  return {
    saveStatus,
    lastSavedAt,
    saveNow,
  }
}
