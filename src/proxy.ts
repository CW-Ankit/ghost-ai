import { clerkMiddleware } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { resolveClerkProxyUrl } from '@/lib/clerk-proxy'

const PUBLIC_ROUTE_PATTERNS = [
  /^\/$/,
  /^\/sign-in(?:\/.*)?$/,
  /^\/sign-up(?:\/.*)?$/,
  /^\/api\/health(?:\/.*)?$/,
  /^\/api\/specs\/upload(?:\/.*)?$/,
  /^\/api\/specs\/.+$/,
  /^\/api\/liveblocks-auth(?:\/.*)?$/,
  /^\/__clerk(?:\/.*)?$/,
]

const EDITOR_ROOM_PATTERN = /^\/editor\/.+$/

// OAuth callbacks host AuthenticateWithRedirectCallback and must be reachable
// even for already signed-in users, or the SSO handshake dies silently.
const SSO_CALLBACK_PATTERN = /^\/(?:sign-in|sign-up)\/sso-callback(?:\/.*)?$/

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname))
}

const clerkProxyUrl = resolveClerkProxyUrl()

export default clerkMiddleware(
  async (auth, req) => {
    const { userId } = await auth()
    const { pathname } = req.nextUrl

    if (isPublicRoute(pathname)) {
      if (
        userId &&
        !SSO_CALLBACK_PATTERN.test(pathname) &&
        (pathname.startsWith('/sign-in') || pathname.startsWith('/sign-up'))
      ) {
        const editorUrl = new URL('/editor', req.url)
        return NextResponse.redirect(editorUrl)
      }
      return
    }

    // Allow editor room route through so public view access can be verified per room
    if (EDITOR_ROOM_PATTERN.test(pathname)) {
      return
    }

    if (!userId) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      const signInUrl = new URL('/sign-in', req.url)
      return NextResponse.redirect(signInUrl)
    }
  },
  {
    ...(clerkProxyUrl ? { proxyUrl: clerkProxyUrl } : {}),
    frontendApiProxy: {
      enabled: true,
      path: '/__clerk',
    },
  }
)

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/:path*',
  ],
}
