'use client'

import React from 'react'
import { LiveblocksProvider, RoomProvider } from '@liveblocks/react'
import { ReactFlowProvider } from '@xyflow/react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Canvas } from './canvas'
import { EditorRoomProvider } from '@/features/editor/context/editor-room-context'
import { AccessDenied } from '@/features/editor/components/access-denied'
import { GhostConnecting } from '@/components/illustrations'

interface CanvasProviderProps {
  roomId: string
  projectId?: string
  children?: React.ReactNode
}

export function CanvasProvider({
  roomId,
  projectId: initialProjectId,
  children,
}: CanvasProviderProps) {
  const project = useQuery(api.projects.getByRoomId, { roomId })
  const projectId = initialProjectId || project?._id

  if (project === null) {
    return <AccessDenied />
  }

  // Mount LiveblocksProvider + RoomProvider in parallel with Convex `getByRoomId`
  // so `/api/liveblocks-auth` (which enforces auth server-side) and the WS handshake
  // overlap instead of waiting on a sequential hop.
  return (
    <LiveblocksProvider authEndpoint="/api/liveblocks-auth">
      <RoomProvider id={roomId} initialPresence={{ cursor: null, thinking: false }}>
        <ReactFlowProvider>
          {project === undefined ? (
            <div className="h-screen w-full flex items-center justify-center bg-base text-text-muted">
              <div className="flex flex-col items-center gap-2 select-none">
                <GhostConnecting size={140} theme="dark" />
                <p className="text-sm font-medium text-text-secondary">Loading project...</p>
              </div>
            </div>
          ) : (
            <EditorRoomProvider project={project} roomId={roomId}>
              <React.Suspense
                fallback={
                  <div className="h-full w-full flex items-center justify-center bg-base text-text-muted">
                    <div className="flex flex-col items-center gap-2 select-none">
                      <GhostConnecting size={140} theme="dark" />
                      <p className="text-sm">Loading canvas...</p>
                    </div>
                  </div>
                }
              >
                {children ||
                  (projectId ? (
                    <Canvas projectId={projectId} />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-base text-text-muted">
                      <div className="flex flex-col items-center gap-2 select-none">
                        <GhostConnecting size={140} theme="dark" />
                        <p className="text-sm">Loading canvas...</p>
                      </div>
                    </div>
                  ))}
              </React.Suspense>
            </EditorRoomProvider>
          )}
        </ReactFlowProvider>
      </RoomProvider>
    </LiveblocksProvider>
  )
}
