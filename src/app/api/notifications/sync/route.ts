import { currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import { getAuthenticatedConvex, handleApiError } from '@/lib/server/api-auth'

export async function POST() {
  const authResult = await getAuthenticatedConvex()
  if (!authResult.ok) return authResult.response

  const internalSecret = process.env.CONVEX_INTERNAL_SECRET
  if (!internalSecret) {
    return NextResponse.json({ synced: 0, skipped: true })
  }

  try {
    const user = await currentUser()
    if (!user) {
      return NextResponse.json({ synced: 0 })
    }

    const emails = user.emailAddresses
      .map((entry) => entry.emailAddress.trim().toLowerCase())
      .filter(Boolean)

    if (emails.length === 0) {
      return NextResponse.json({ synced: 0 })
    }

    const result = await authResult.ctx.convex.mutation(api.notifications.syncRecipientIdentity, {
      emails,
      internalSecret,
    })

    return NextResponse.json(result)
  } catch (error) {
    return handleApiError(error, 'Failed to sync notifications')
  }
}
