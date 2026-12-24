import { Suspense } from 'react'
import { Skeleton } from '@/components/layouts/loading-skeleton'
import { AuthLayout, InviteAcceptView } from '@/features/auth'

async function InviteAcceptContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <InviteAcceptView token={token} />
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthLayout title="Organization invitation">
      <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-2xl" />}>
        <InviteAcceptContent params={params} />
      </Suspense>
    </AuthLayout>
  )
}
