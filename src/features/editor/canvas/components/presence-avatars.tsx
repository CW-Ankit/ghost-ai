'use client'

import React, { useMemo } from 'react'
import { useOthers } from '@liveblocks/react'
import { useUser } from '@clerk/nextjs'
import { useReactFlow, useViewport } from '@xyflow/react'
import { useAppSettings } from '@/hooks/use-app-settings'

function getInitials(name?: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

interface CollaboratorInfo {
  id: string
  name: string
  avatar?: string
  color: string
  isThinking?: boolean
  cursor?: { x: number; y: number } | null
  selectedNodeIds?: string[]
}

export function PresenceAvatars() {
  const { user } = useUser()
  const others = useOthers()
  const { settings } = useAppSettings()
  const { setCenter, fitView, getNode } = useReactFlow()
  const { zoom } = useViewport()

  const currentUserId = user?.id

  // Filter out the current user and deduplicate by user ID
  const collaborators = useMemo(() => {
    const seen = new Set<string>()
    const list: CollaboratorInfo[] = []

    for (const other of others) {
      const otherUserId = other.id || other.info?.displayName || String(other.connectionId)

      if (currentUserId && other.id === currentUserId) {
        continue
      }
      if (seen.has(otherUserId)) {
        continue
      }
      seen.add(otherUserId)

      list.push({
        id: otherUserId,
        name: other.info?.displayName || 'Collaborator',
        avatar: other.info?.avatar,
        color: other.info?.cursorColor || '#00c8d4',
        isThinking: Boolean(other.presence?.thinking),
        cursor: other.presence?.cursor,
        selectedNodeIds: other.presence?.selectedNodeIds,
      })
    }

    return list
  }, [others, currentUserId])

  if (!settings.showPresenceAvatars || collaborators.length === 0) {
    return null
  }

  const handleJumpToCollaborator = (collab: CollaboratorInfo) => {
    if (collab.cursor) {
      setCenter(collab.cursor.x, collab.cursor.y, {
        zoom: Math.max(zoom, 0.85),
        duration: 340,
      })
      return
    }
    const firstNodeId = collab.selectedNodeIds?.[0]
    if (firstNodeId && getNode(firstNodeId)) {
      fitView({ nodes: [{ id: firstNodeId }], duration: 340, padding: 0.45 })
    }
  }

  const maxVisible = 5
  const visibleCollaborators = collaborators.slice(0, maxVisible)
  const overflowCount = collaborators.length - maxVisible

  return (
    <div
      data-canvas-chrome="true"
      className="absolute top-4 right-4 z-30 flex items-center gap-2 p-1.5 bg-bg-surface/85 backdrop-blur-md border border-border-default rounded-2xl shadow-xl animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Collaborator Avatars */}
      <div className="flex items-center -space-x-2">
        {visibleCollaborators.map((collab) => {
          const canJump = Boolean(collab.cursor || collab.selectedNodeIds?.length)
          return (
            <button
              key={collab.id}
              type="button"
              onClick={() => handleJumpToCollaborator(collab)}
              disabled={!canJump}
              className="relative inline-block select-none transition-transform hover:scale-110 hover:z-10 disabled:hover:scale-100"
              title={
                collab.isThinking
                  ? `${collab.name} (thinking...)`
                  : canJump
                    ? `${collab.name} — Click to jump to location`
                    : collab.name
              }
            >
              {collab.avatar ? (
                <img
                  src={collab.avatar}
                  alt={collab.name}
                  className={`h-8 w-8 rounded-full object-cover ring-2 ring-bg-surface border ${
                    collab.isThinking
                      ? 'border-accent-ai shadow-[0_0_8px_rgba(168,85,247,0.5)]'
                      : 'border-border-subtle'
                  }`}
                />
              ) : (
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-bg-base ring-2 ring-bg-surface border ${
                    collab.isThinking
                      ? 'border-accent-ai shadow-[0_0_8px_rgba(168,85,247,0.5)]'
                      : 'border-border-subtle'
                  }`}
                  style={{ backgroundColor: collab.color }}
                >
                  {getInitials(collab.name)}
                </div>
              )}

              {collab.isThinking && (
                <span
                  className="absolute -top-0.5 -right-0.5 flex h-3 w-3"
                  title="AI Generation in progress"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-ai opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-accent-ai border-2 border-bg-surface" />
                </span>
              )}
            </button>
          )
        })}

        {overflowCount > 0 && (
          <div
            className="h-8 w-8 rounded-full bg-bg-elevated border border-border-subtle flex items-center justify-center text-xs font-medium text-text-secondary ring-2 ring-bg-surface select-none"
            title={`${overflowCount} more collaborator${overflowCount > 1 ? 's' : ''}`}
          >
            +{overflowCount}
          </div>
        )}
      </div>
    </div>
  )
}
