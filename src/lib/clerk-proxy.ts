/**
 * Resolves the Clerk Frontend API proxy URL from NEXT_PUBLIC_CLERK_PROXY_URL,
 * stripping trailing slashes and rewriting the unreachable legacy
 * `accounts.ghost-ai-zeta.vercel.app` host to the active production proxy.
 *
 * Preview deployments run on dynamic `*.vercel.app` origins that do not match
 * the production proxy host, so they omit `proxyUrl` and use direct Clerk FAPI.
 */
export function resolveClerkProxyUrl(): string | undefined {
  const vercelEnv = process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV
  if (vercelEnv === 'preview') return undefined

  const raw = process.env.NEXT_PUBLIC_CLERK_PROXY_URL?.trim()
  if (!raw) return undefined
  const cleaned = raw.replace(/\/+$/, '')
  if (cleaned === 'https://accounts.ghost-ai-zeta.vercel.app/__clerk') {
    return 'https://ghost-ai-zeta.vercel.app/__clerk'
  }
  return cleaned || undefined
}

/**
 * Resolves a local Clerk route or redirect path, ignoring unreachable
 * `accounts.ghost-ai-zeta.vercel.app` fallback URLs if configured in env.
 */
export function resolveClerkRouteUrl(raw: string | undefined, fallback: string): string {
  const cleaned = raw?.trim()
  if (!cleaned) return fallback
  if (cleaned.includes('accounts.ghost-ai-zeta.vercel.app')) return fallback
  return cleaned
}
