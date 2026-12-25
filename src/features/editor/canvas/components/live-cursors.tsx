'use client'

import React, { useCallback, useMemo } from 'react'
import { useOthers } from '@liveblocks/react'
import { useUser } from '@clerk/nextjs'
import { useNodes, useViewport } from '@xyflow/react'
import { useAppSettings } from '@/hooks/use-app-settings'
import type { CanvasNode } from '@/lib/canvas/types'
import { getNodeDimensions } from '../lib/canvas-actions'

function getInitials(name?: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function LiveCursorsComponent() {
  const { user } = useUser()
  const others = useOthers()
  const { x: viewportX, y: viewportY, zoom } = useViewport()
  const { settings } = useAppSettings()

  const currentUserId = user?.id

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
      {others.map((other) => {
        if (!other.presence?.cursor) return null
        if (currentUserId && other.id === currentUserId) return null

        const { x, y } = other.presence.cursor
        const screenX = x * zoom + viewportX
        const screenY = y * zoom + viewportY
        const color = other.info?.cursorColor || '#5ba8dc'
        const name = other.info?.displayName || 'Collaborator'
        const avatar = other.info?.avatar

        return (
          <div
            key={other.connectionId}
            className="absolute top-0 left-0 transition-transform duration-75 ease-out pointer-events-none select-none flex items-start gap-1"
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
            }}
          >
            {/* Cursor Pointer SVG */}
            <svg
              className="h-5 w-5 -translate-x-[1px] -translate-y-[1px] drop-shadow-md"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.5 16.8829L0.5 1.19841L11.7841 12.3673H5.65376Z"
                fill={color}
                stroke="#000814"
                strokeWidth="1.5"
              />
            </svg>

            {/* Attached Name Badge + Optional Profile Avatar */}
            {(settings.showCursorLabels || settings.showCursorAvatars) && (
              <div
                className={`flex items-center gap-1.5 shadow-lg whitespace-nowrap text-bg-base -ml-1 mt-3 transition-all ${
                  settings.showCursorAvatars
                    ? 'pl-1 pr-2.5 py-0.5 rounded-full'
                    : 'px-2 py-0.5 text-[11px] rounded-full'
                }`}
                style={{ backgroundColor: color }}
              >
                {settings.showCursorAvatars &&
                  (avatar ? (
                    <img
                      src={avatar}
                      alt={name}
                      className="h-4 w-4 rounded-full object-cover ring-1 ring-bg-base/40 shrink-0"
                    />
                  ) : (
                    <div className="h-4 w-4 rounded-full flex items-center justify-center text-[10px] font-bold bg-bg-base/20 text-bg-base ring-1 ring-bg-base/30 shrink-0">
                      {getInitials(name)}
                    </div>
                  ))}
                {settings.showCursorLabels && (
                  <span className="text-[11px] font-medium leading-none">{name}</span>
                )}
                {other.presence?.thinking && (
                  <span className="ml-1 opacity-80 animate-pulse text-[10px]">thinking...</span>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export const LiveCursors = React.memo(LiveCursorsComponent)

interface CollaboratorSelectionEntry {
  connectionId: number
  color: string
  name: string
  selectedIds: string[]
}

function sameSelections(
  a: CollaboratorSelectionEntry[],
  b: CollaboratorSelectionEntry[]
): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].connectionId !== b[i].connectionId ||
      a[i].color !== b[i].color ||
      a[i].name !== b[i].name ||
      a[i].selectedIds.length !== b[i].selectedIds.length
    ) {
      return false
    }
    for (let j = 0; j < a[i].selectedIds.length; j++) {
      if (a[i].selectedIds[j] !== b[i].selectedIds[j]) return false
    }
  }
  return true
}

function CollaboratorSelectionBoxes({
  selections,
}: {
  selections: CollaboratorSelectionEntry[]
}) {
  const nodes = useNodes<CanvasNode>()
  const { x: viewportX, y: viewportY, zoom } = useViewport()
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-15">
      {selections.map((entry) =>
        entry.selectedIds.map((nodeId) => {
          const node = nodeMap.get(nodeId)
          if (!node) return null
          const dim = getNodeDimensions(node)
          const left = node.position.x * zoom + viewportX - 4
          const top = node.position.y * zoom + viewportY - 4
          const width = dim.width * zoom + 8
          const height = dim.height * zoom + 8

          return (
            <div
              key={`${entry.connectionId}-${nodeId}`}
              className="absolute rounded-xl pointer-events-none transition-transform duration-75"
              style={{
                left,
                top,
                width,
                height,
                border: `1.5px dashed ${entry.color}`,
                boxShadow: `0 0 0 1px ${entry.color}25`,
              }}
            >
              <span
                className="absolute -top-4 right-0 px-1.5 py-0.5 rounded text-[10px] font-medium text-bg-base whitespace-nowrap shadow-sm"
                style={{ backgroundColor: entry.color }}
              >
                {entry.name}
              </span>
            </div>
          )
        })
      )}
    </div>
  )
}

function CollaboratorSelectionsComponent() {
  const { user } = useUser()
  const { settings } = useAppSettings()
  const currentUserId = user?.id

  // Ignore cursor/thinking churn so selection boxes only update when selections change.
  const selections = useOthers(
    useCallback(
      (others): CollaboratorSelectionEntry[] => {
        const list: CollaboratorSelectionEntry[] = []
        for (const other of others) {
          if (currentUserId && other.id === currentUserId) continue
          const selectedIds = other.presence?.selectedNodeIds
          if (!Array.isArray(selectedIds) || selectedIds.length === 0) continue
          list.push({
            connectionId: other.connectionId,
            color: other.info?.cursorColor || '#5ba8dc',
            name: other.info?.displayName || 'Collaborator',
            selectedIds,
          })
        }
        return list
      },
      [currentUserId]
    ),
    sameSelections
  )

  if (!settings.showPresenceAvatars || selections.length === 0) return null

  return <CollaboratorSelectionBoxes selections={selections} />
}

export const CollaboratorSelections = React.memo(CollaboratorSelectionsComponent)
