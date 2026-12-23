import { describe, expect, it } from 'vitest'
import { buildSentryEnvelope, parseSentryDsn } from './error-reporting'

describe('error-reporting', () => {
  it('returns null for empty or invalid DSNs', () => {
    expect(parseSentryDsn('')).toBeNull()
    expect(parseSentryDsn(undefined)).toBeNull()
    expect(parseSentryDsn('not-a-url')).toBeNull()
    expect(parseSentryDsn('https://example.com/123')).toBeNull()
  })

  it('parses standard Sentry DSN into envelope endpoint', () => {
    const parsed = parseSentryDsn('https://public123@o456.ingest.sentry.io/789')
    expect(parsed).toEqual({
      publicKey: 'public123',
      endpoint: 'https://o456.ingest.sentry.io/api/789/envelope/',
      projectId: '789',
    })
  })

  it('builds a valid three-line Sentry envelope payload', () => {
    const parsed = parseSentryDsn('https://public123@o456.ingest.sentry.io/789')!
    const envelope = buildSentryEnvelope(parsed, new Error('Boom'), {
      source: 'api_route',
      status: 500,
      path: '/api/projects',
    })
    const lines = envelope.split('\n')
    expect(lines).toHaveLength(3)

    const header = JSON.parse(lines[0]) as { event_id: string; sent_at: string }
    const itemHeader = JSON.parse(lines[1]) as { type: string }
    const payload = JSON.parse(lines[2]) as {
      level: string
      tags: Record<string, string>
      exception: { values: Array<{ type: string; value: string }> }
    }

    expect(header.event_id).toHaveLength(32)
    expect(itemHeader.type).toBe('event')
    expect(payload.level).toBe('error')
    expect(payload.tags.source).toBe('api_route')
    expect(payload.tags.status).toBe('500')
    expect(payload.exception.values[0]).toEqual({ type: 'Error', value: 'Boom' })
  })
})
