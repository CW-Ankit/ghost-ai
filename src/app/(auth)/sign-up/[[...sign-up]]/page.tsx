import { Suspense } from 'react'
import { GhostSignUp } from '@/features/auth'
import { AuthLayout } from '@/features/auth'

export default function SignUpPage() {
  return (
    <AuthLayout title="Sign Up">
      <Suspense
        fallback={<div className="h-[360px] w-full animate-pulse rounded-2xl bg-bg-surface/60" />}
      >
        <GhostSignUp />
      </Suspense>
    </AuthLayout>
  )
}
