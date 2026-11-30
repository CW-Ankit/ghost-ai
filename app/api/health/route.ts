import { NextResponse } from 'next/server'

export async function GET() {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
  let convexReachable = false

  if (convexUrl) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    try {
      const res = await fetch(convexUrl, { method: 'HEAD', signal: controller.signal })
      convexReachable = res.status < 500
    } catch {
      convexReachable = false
    } finally {
      clearTimeout(timer)
    }
  }

  const services = {
    convexConfigured: Boolean(convexUrl),
    convexReachable,
    clerkConfigured: Boolean(
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
    ),
    liveblocksConfigured: Boolean(
      process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY && process.env.LIVEBLOCKS_SECRET_KEY
    ),
    vercelBlobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  }

  // Convex is the primary datastore, so reachability is part of the health
  // gate - "configured but unreachable" is degraded, not ok.
  const healthy =
    services.convexConfigured &&
    services.convexReachable &&
    services.clerkConfigured &&
    services.liveblocksConfigured

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services,
    },
    { status: healthy ? 200 : 503 }
  )
}
