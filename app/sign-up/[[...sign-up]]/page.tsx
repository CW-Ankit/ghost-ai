import { Suspense } from 'react'
import { GhostSignUp } from '@/components/clerk/ghost-auth-forms'
import { AuthLayout } from '@/components/auth/auth-layout'

export default function SignUpPage() {
  return (
    <AuthLayout title="Sign Up">
      <Suspense
        fallback={<div className="h-[360px] w-full animate-pulse rounded-2xl bg-[#0e141c]/60" />}
      >
        <GhostSignUp />
      </Suspense>
    </AuthLayout>
  )
}
