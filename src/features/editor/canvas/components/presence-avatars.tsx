'use client'

import React, { useCallback } from 'react'
import { useOthers, useRoom } from '@liveblocks/react'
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
  connectionId: number
  name: string
  avatar?: string
  color: string
  isThinking: boolean
  canJump: boolean
}

function sameCollaboratorSummaries(a: CollaboratorInfo[], b: CollaboratorInfo[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].connectionId !== b[i].connectionId ||
      a[i].name !== b[i].name ||
      a[i].avatar !== b[i].avatar ||
      a[i].color !== b[i].color ||
      a[i].isThinking !== b[i].isThinking ||
      a[i].canJump !== b[i].canJump
    ) {
      return false
    }
  }
  return true
}

export function PresenceAvatars() {
  const { user } = useUser()
  const room = useRoom()
  const { settings } = useAppSettings()
  const { setCenter, fitView, getNode } = useReactFlow()
  const { zoom } = useViewport()

  const currentUserId = user?.id

  // Select only stable avatar fields so 60fps cursor moves never re-render this bar.
  const collaborators = useOthers(
    useCallback(
      (others): CollaboratorInfo[] => {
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
            connectionId: other.connectionId,
            name: other.info?.displayName || 'Collaborator',
            avatar: other.info?.avatar,
            color: other.info?.cursorColor || '#5ba8dc',
            isThinking: Boolean(other.presence?.thinking),
            canJump: Boolean(other.presence?.cursor || other.presence?.selectedNodeIds?.length),
          })
        }

        return list
      },
      [currentUserId]
    ),
    sameCollaboratorSummaries
  )

  if (!settings.showPresenceAvatars || collaborators.length === 0) {
    return null
  }

  const handleJumpToCollaborator = (collab: CollaboratorInfo) => {
    const liveOther = room
      .getOthers()
      .find((other) => other.connectionId === collab.connectionId || other.id === collab.id)
    if (!liveOther) return

    if (liveOther.presence?.cursor) {
      setCenter(liveOther.presence.cursor.x, liveOther.presence.cursor.y, {
        zoom: Math.max(zoom, 0.85),
        duration: 340,
      })
      return
    }
    const firstNodeId = liveOther.presence?.selectedNodeIds?.[0]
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
      className="absolute top-4 right-4 z-30 flex items-center gap-2 p-1.5 bg-bg-surface/85 backdrop-blur-md rounded-2xl shadow-xl animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Collaborator Avatars */}
      <div className="flex items-center -space-x-2">
        {visibleCollaborators.map((collab) => {
          return (
            <button
              key={collab.id}
              type="button"
              onClick={() => handleJumpToCollaborator(collab)}
              disabled={!collab.canJump}
              className="relative inline-block select-none transition-transform hover:scale-110 hover:z-10 disabled:hover:scale-100"
              title={
                collab.isThinking
                  ? `${collab.name} (thinking...)`
                  : collab.canJump
                    ? `${collab.name} — Click to jump to location`
                    : collab.name
              }
            >
              {collab.avatar ? (
                <img
                  src={collab.avatar}
                  alt={collab.name}
                  className={`h-8 w-8 rounded-full object-cover ring-2 ring-bg-surface ${
                    collab.isThinking
                      ? 'border border-accent-primary-text shadow-[0_0_8px_rgba(91,168,220,0.5)]'
                      : ''
                  }`}
                />
              ) : (
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-bg-base ring-2 ring-bg-surface ${
                    collab.isThinking
                      ? 'border border-accent-primary-text shadow-[0_0_8px_rgba(91,168,220,0.5)]'
                      : ''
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
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-primary-text opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-accent-primary border-2 border-bg-surface" />
                </span>
              )}
            </button>
          )
        })}

        {overflowCount > 0 && (
          <div
            className="h-8 w-8 rounded-full bg-bg-elevated flex items-center justify-center text-xs font-medium text-text-secondary ring-2 ring-bg-surface select-none"
            title={`${overflowCount} more collaborator${overflowCount > 1 ? 's' : ''}`}
          >
            +{overflowCount}
          </div>
        )}
      </div>
    </div>
  )
}
