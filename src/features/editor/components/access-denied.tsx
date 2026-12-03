'use client'

import React from 'react'
import Link from 'next/link'
import { GhostLockedRoom } from '@/components/illustrations'
import { editorButtonClass } from '@/components/ui/editor-button-styles'

export function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-base text-center p-6">
      <div className="bg-bg-surface border border-border-default p-8 rounded-3xl max-w-md w-full flex flex-col items-center gap-4 shadow-2xl">
        <div className="select-none mb-1">
          <GhostLockedRoom size={160} theme="dark" accent="alert" />
        </div>
        <h1 className="text-2xl font-semibold text-text-primary">
          Access denied
        </h1>
        <p className="text-text-secondary">
          You don&apos;t have access to this project, or it no longer exists.
        </p>
        <Link
          href="/editor"
          className={editorButtonClass({ tone: 'primary', size: 'md', className: 'mt-4 px-5' })}
        >
          Back to projects
        </Link>
      </div>
    </div>
  )
}
