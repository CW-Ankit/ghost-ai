'use client'

import { useEffect } from 'react'
import { reportError } from '@/lib/error-reporting'

export default function RootGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    reportError(error, {
      source: 'global_error_boundary',
      tags: error.digest ? { digest: error.digest } : undefined,
    })
  }, [error])

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg-base text-text-primary flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-3xl bg-bg-surface p-8 text-center space-y-4 shadow-2xl">
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-xs text-text-muted leading-relaxed">
            An unexpected error interrupted this page. Try reloading.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-9 items-center justify-center rounded-xl bg-accent-primary px-5 text-xs font-medium text-primary-foreground hover:brightness-110 cursor-pointer"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
