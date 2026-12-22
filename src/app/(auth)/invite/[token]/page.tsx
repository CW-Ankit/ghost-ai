import { Suspense } from 'react'
import { AuthLayout, InviteAcceptView } from '@/features/auth'

async function InviteAcceptContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <InviteAcceptView token={token} />
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthLayout title="Organization invitation">
      <Suspense
        fallback={<div className="h-[240px] w-full animate-pulse rounded-2xl bg-bg-surface/60" />}
      >
        <InviteAcceptContent params={params} />
      </Suspense>
    </AuthLayout>
  )
}
