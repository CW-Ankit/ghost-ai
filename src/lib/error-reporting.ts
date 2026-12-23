export interface ParsedSentryDsn {
  publicKey: string
  endpoint: string
  projectId: string
}

export interface ErrorReportContext {
  source: string
  status?: number
  path?: string
  tags?: Record<string, string>
}

export function parseSentryDsn(rawDsn?: string | null): ParsedSentryDsn | null {
  const trimmed = rawDsn?.trim()
  if (!trimmed) return null

  try {
    const url = new URL(trimmed)
    const publicKey = url.username
    const segments = url.pathname.split('/').filter(Boolean)
    const projectId = segments.pop()
    if (!publicKey || !projectId || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
      return null
    }
    const basePath = segments.length > 0 ? `/${segments.join('/')}` : ''
    const endpoint = `${url.protocol}//${url.host}${basePath}/api/${projectId}/envelope/`
    return { publicKey, endpoint, projectId }
  } catch {
    return null
  }
}

export function buildSentryEnvelope(
  dsn: ParsedSentryDsn,
  error: unknown,
  context: ErrorReportContext
): string {
  const err = error instanceof Error ? error : new Error(String(error))
  const eventId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`.slice(0, 32)

  const header = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn: `${new URL(dsn.endpoint).origin}/${dsn.projectId}`,
  })

  const itemHeader = JSON.stringify({ type: 'event' })
  const payload = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    level: 'error',
    platform: 'javascript',
    environment: process.env.NODE_ENV || 'development',
    tags: {
      source: context.source,
      ...(context.status !== undefined ? { status: String(context.status) } : {}),
      ...(context.tags ?? {}),
    },
    ...(context.path ? { request: { url: context.path } } : {}),
    exception: {
      values: [
        {
          type: err.name || 'Error',
          value: err.message || 'Unknown error',
        },
      ],
    },
  })

  return `${header}\n${itemHeader}\n${payload}`
}

function resolveDsn(): string | undefined {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_SENTRY_DSN
  }
  return process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN
}

/**
 * Lightweight, zero-dependency Sentry envelope reporter.
 * Safe to call in browser, Edge, and Node runtimes; silently no-ops when no DSN is configured.
 */
export function reportError(error: unknown, context: ErrorReportContext): void {
  const parsed = parseSentryDsn(resolveDsn())
  if (!parsed) return

  try {
    const body = buildSentryEnvelope(parsed, error, context)
    const headers = {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=ghost-ai/1.0`,
    }
    void fetch(parsed.endpoint, {
      method: 'POST',
      headers,
      body,
      keepalive: true,
    }).catch(() => {
      // Never cascade error reporting failures into app runtime errors.
    })
  } catch {
    // Ignore serialization or network setup errors.
  }
}
