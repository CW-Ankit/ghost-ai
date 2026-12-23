import { Suspense } from 'react'
import { connection } from 'next/server'
import Link from 'next/link'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { getOptionalConvex, readVerifiedArtifact } from '@/lib/server/api-auth'
import { PublicSpecView } from '@/features/editor'
import { GhostLockedRoom } from '@/components/illustrations'

function SpecNotAccessible() {
  return (
    <main className="min-h-screen w-full bg-bg-base text-text-primary flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-bg-surface p-8 text-center flex flex-col items-center gap-4 shadow-2xl">
        <GhostLockedRoom size={140} theme="dark" />
        <div className="space-y-1.5">
          <h1 className="font-heading text-lg font-semibold text-text-primary">
            Specification unavailable
          </h1>
          <p className="text-xs text-text-muted leading-relaxed">
            This specification may be private, deleted, or require you to sign in with an invited
            account.
          </p>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          <Link
            href="/sign-in"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-accent-primary px-4 text-xs font-medium text-primary-foreground hover:brightness-110"
          >
            Sign in
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-bg-elevated px-4 text-xs font-medium text-text-secondary hover:text-text-primary"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  )
}

async function SpecContent({ params }: { params: Promise<{ specId: string }> }) {
  await connection()
  const { specId } = await params
  const { convex } = await getOptionalConvex()

  let shareable = null
  try {
    shareable = await convex.query(api.specs.getShareableById, {
      specId: specId as Id<'specs'>,
    })
  } catch {
    return <SpecNotAccessible />
  }

  if (!shareable) {
    return <SpecNotAccessible />
  }

  const artifact = await readVerifiedArtifact(shareable.filePath)
  if (!artifact.ok) {
    return <SpecNotAccessible />
  }

  return (
    <PublicSpecView
      specId={String(shareable._id)}
      title={shareable.title}
      markdown={artifact.content}
      projectName={shareable.projectName}
      roomId={shareable.roomId}
      publicAccess={shareable.publicAccess}
      updatedAt={shareable.updatedAt}
    />
  )
}

export default function ShareableSpecPage({
  params,
}: {
  params: Promise<{ specId: string }>
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen w-full bg-bg-base text-text-muted flex items-center justify-center text-xs">
          Loading specification...
        </main>
      }
    >
      <SpecContent params={params} />
    </Suspense>
  )
}
