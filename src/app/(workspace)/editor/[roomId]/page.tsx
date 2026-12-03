import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { WorkspaceShell } from '@/features/editor'
import { auth } from '@clerk/nextjs/server'
import { CanvasProvider } from '@/features/editor'
import { Canvas } from '@/features/editor'
import { checkProjectAccess } from '@/lib/server/project-access'

async function EditorRoomContent({ params }: { params: Promise<{ roomId: string }> }) {
  await connection()
  const { roomId } = await params

  // 1. Auth & Public Access Check
  const { userId } = await auth()
  if (!userId) {
    const project = await checkProjectAccess(roomId)
    // If project doesn't exist or is not public, require sign-in
    if (!project || !project.isReadOnly) {
      redirect('/sign-in')
    }
  }

  return (
    <CanvasProvider roomId={roomId}>
      <WorkspaceShell>
        <Canvas />
      </WorkspaceShell>
    </CanvasProvider>
  )
}

export default function EditorRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-bg-base" />}>
      <EditorRoomContent params={params} />
    </Suspense>
  )
}
