import { Suspense } from 'react'
import { GhostSignIn } from '@/components/clerk/ghost-auth-forms'
import { AuthLayout } from '@/components/auth/auth-layout'

export default function SignInPage() {
  return (
    <AuthLayout title="Sign In">
      <Suspense
        fallback={<div className="h-[360px] w-full animate-pulse rounded-2xl bg-[#0e141c]/60" />}
      >
        <GhostSignIn />
      </Suspense>
    </AuthLayout>
  )
}
