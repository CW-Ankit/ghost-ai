import { Suspense } from 'react'
import { GhostSignIn } from '@/features/auth'
import { AuthLayout } from '@/features/auth'

export default function SignInPage() {
  return (
    <AuthLayout title="Sign In">
      <Suspense
        fallback={<div className="h-[360px] w-full animate-pulse rounded-2xl bg-bg-surface/60" />}
      >
        <GhostSignIn />
      </Suspense>
    </AuthLayout>
  )
}
