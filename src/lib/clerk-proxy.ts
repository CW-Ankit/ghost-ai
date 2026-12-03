/**
 * Resolves the Clerk Frontend API proxy URL from NEXT_PUBLIC_CLERK_PROXY_URL,
 * stripping trailing slashes and rewriting the unreachable legacy
 * `accounts.ghost-ai-zeta.vercel.app` host to the active production proxy.
 */
export function resolveClerkProxyUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_CLERK_PROXY_URL?.trim()
  if (!raw) return undefined
  const cleaned = raw.replace(/\/+$/, '')
  if (cleaned === 'https://accounts.ghost-ai-zeta.vercel.app/__clerk') {
    return 'https://ghost-ai-zeta.vercel.app/__clerk'
  }
  return cleaned || undefined
}
