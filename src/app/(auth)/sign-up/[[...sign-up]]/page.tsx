import { Suspense } from 'react'
import { Skeleton } from '@/components/layouts/loading-skeleton'
import { GhostSignUp, AuthLayout } from '@/features/auth'

export default function SignUpPage() {
  return (
    <AuthLayout title="Sign Up">
      <Suspense fallback={<Skeleton className="h-[360px] w-full rounded-2xl" />}>
        <GhostSignUp />
      </Suspense>
    </AuthLayout>
  )
}
