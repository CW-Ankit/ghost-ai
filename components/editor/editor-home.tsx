'use client'

import React from 'react'
import { EditorButton } from './editor-button'
import { GhostEmptyState } from '@/components/illustrations'

interface EditorHomeProps {
  onNewProject: () => void
}

export function EditorHome({ onNewProject }: EditorHomeProps) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center text-center p-6">
      <div className="mb-4 select-none">
        <GhostEmptyState
          width={160}
          speed={1.2}
          paused={false}
          theme="dark"
        />
      </div>
      <h1 className="text-3xl font-heading font-semibold text-text-primary mb-2">
        No projects yet
      </h1>
      <p className="text-text-secondary max-w-md mb-8">
        Create a project to start designing.
      </p>
      <EditorButton tone="primary" size="lg" onClick={onNewProject} className="h-12 px-6 text-base">
        New Project
      </EditorButton>
    </div>
  )
}
