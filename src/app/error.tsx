'use client'

import React, { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GhostErrorTripped, GhostShieldBlocked } from '@/components/illustrations'
import { reportError } from '@/lib/error-reporting'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Application runtime error:', error)
    reportError(error, {
      source: 'app_error_boundary',
      path: typeof window !== 'undefined' ? window.location.pathname : undefined,
      tags: error.digest ? { digest: error.digest } : undefined,
    })
  }, [error])

  const isClerkBlocked =
    error.message?.includes('failed_to_load_clerk_js') ||
    error.message?.includes('Failed to load Clerk JS') ||
    error.name === 'ClerkRuntimeError'

  const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'this site'

  if (isClerkBlocked) {
    return (
      <div className="min-h-screen bg-bg-base text-text-primary flex items-center justify-center p-6 selection:bg-accent-primary/35">
        <div className="max-w-md w-full bg-bg-surface border border-border-default rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center">
          <div className="select-none mb-3">
            <GhostShieldBlocked size={160} theme="dark" />
          </div>

          <h1 className="text-xl font-semibold font-heading text-text-primary mb-2">
            Sign-in script blocked
          </h1>

          <p className="text-xs text-text-secondary leading-relaxed mb-6">
            Your browser may be blocking the sign-in script (
            <code className="font-mono text-accent-primary-text bg-bg-elevated px-1.5 py-0.5 rounded text-[11px]">
              *.clerk.accounts.dev
            </code>
            ).
          </p>

          <div className="w-full bg-bg-elevated/70 border border-border-subtle rounded-2xl p-4 text-left text-xs space-y-2.5 mb-6 text-text-secondary">
            <div className="font-semibold text-text-primary flex items-center gap-1.5">
              <span>How to fix it</span>
            </div>
            <ol className="list-decimal pl-4 space-y-1.5 text-[11.5px] leading-relaxed text-text-muted">
              <li>
                Open your browser&apos;s ad blocker.
              </li>
              <li>
                Allow this site in the blocker for{' '}
                <span className="font-mono text-text-primary">{siteOrigin}</span>.
              </li>
              <li>Reload this page.</li>
            </ol>
          </div>

          <div className="flex items-center gap-3 w-full">
            <Button
              variant="default"
              onClick={() => reset()}
              className="flex-1 bg-accent-primary text-primary-foreground hover:brightness-110 font-medium h-10 rounded-xl gap-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => window.location.reload()}
              className="flex-1 border-border-subtle bg-bg-subtle text-text-secondary hover:text-text-primary h-10 rounded-xl text-xs"
            >
              <span>Reload Page</span>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg-base text-text-primary flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-bg-surface border border-border-default rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center">
        <div className="select-none mb-2">
          <GhostErrorTripped size={160} theme="dark" accent="red" />
        </div>

        <h1 className="text-lg font-semibold font-heading text-text-primary mb-2">
          Something went wrong
        </h1>

        <p title={error.message} className="text-xs text-text-muted mb-6 leading-relaxed max-w-sm">
          Try again. If the problem continues, reload the page.
        </p>

        <Button
          variant="default"
          onClick={() => reset()}
          className="bg-accent-primary text-primary-foreground hover:brightness-110 font-medium h-9 px-6 rounded-xl gap-2 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Try Again</span>
        </Button>
      </div>
    </div>
  )
}
