import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { GhostNotFound } from '@/components/illustrations'
import { editorButtonClass } from '@/components/editor/editor-button-styles'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-bg-base text-text-primary flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-bg-surface border border-border-default rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center">
        <div className="select-none mb-2">
          <GhostNotFound size={160} theme="dark" />
        </div>

        <h1 className="text-xl font-semibold font-heading text-text-primary mb-2">
          We couldn&apos;t find that canvas
        </h1>

        <p className="text-xs text-text-muted mb-6 leading-relaxed max-w-sm">
          The link may be expired, moved, or mistyped. Head back to your workspace to keep building.
        </p>

        <Link
          href="/editor"
          className={editorButtonClass({ tone: 'primary', size: 'md', className: 'px-5 gap-2' })}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </Link>
      </div>
    </div>
  )
}
