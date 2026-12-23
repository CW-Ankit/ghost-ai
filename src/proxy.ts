import { clerkMiddleware } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { resolveClerkProxyUrl, resolveClerkRouteUrl } from '@/lib/clerk-proxy'

const PUBLIC_ROUTE_PATTERNS = [
  /^\/$/,
  /^\/privacy(?:\/.*)?$/,
  /^\/terms(?:\/.*)?$/,
  /^\/sign-in(?:\/.*)?$/,
  /^\/sign-up(?:\/.*)?$/,
  /^\/invite(?:\/.*)?$/,
  /^\/spec(?:\/.*)?$/,
  /^\/api\/health(?:\/.*)?$/,
  /^\/api\/specs\/upload(?:\/.*)?$/,
  /^\/api\/specs\/.+$/,
  /^\/api\/liveblocks-auth(?:\/.*)?$/,
  /^\/__clerk(?:\/.*)?$/,
]

const PROTECTED_WORKSPACE_PATTERN = /^\/editor\/?$/

// OAuth callbacks host AuthenticateWithRedirectCallback and must be reachable
// even for already signed-in users, or the SSO handshake dies silently.
const SSO_CALLBACK_PATTERN = /^\/(?:sign-in|sign-up)\/sso-callback(?:\/.*)?$/

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname))
}

const clerkProxyUrl = resolveClerkProxyUrl()
const signInUrl = resolveClerkRouteUrl(process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL, '/sign-in')
const signUpUrl = resolveClerkRouteUrl(process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL, '/sign-up')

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

    if (!userId) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      // Only gate the authenticated workspace root here; `/editor/[roomId]`
      // verifies public vs private access per room, and unknown routes 404 naturally.
      if (PROTECTED_WORKSPACE_PATTERN.test(pathname)) {
        const redirectTarget = new URL(signInUrl, req.url)
        return NextResponse.redirect(redirectTarget)
      }
    }
  },
  {
    ...(clerkProxyUrl
      ? {
          proxyUrl: clerkProxyUrl,
          frontendApiProxy: {
            enabled: true,
            path: '/__clerk',
          },
        }
      : {}),
    signInUrl,
    signUpUrl,
  }
)

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/:path*',
  ],
}
