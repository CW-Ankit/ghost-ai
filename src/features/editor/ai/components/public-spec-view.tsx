'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUpRight, Check, Copy, Download, Globe, Lock, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { EditorButton } from '@/components/ui/editor-button'
import { Logo } from '@/components/ui/logo'
import { SPEC_MARKDOWN_COMPONENTS } from '../lib/markdown-components'
import { printSpecDocument } from '../lib/print-spec'

interface PublicSpecViewProps {
  specId: string
  title: string
  markdown: string
  projectName: string
  roomId: string
  publicAccess: 'PRIVATE' | 'VIEW_ONLY'
  updatedAt: number
}

export function PublicSpecView({
  specId,
  title,
  markdown,
  projectName,
  roomId,
  publicAccess,
  updatedAt,
}: PublicSpecViewProps) {
  const markdownRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
      setCopied(true)
      toast.success('Markdown copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy Markdown')
    }
  }

  const handleDownload = () => {
    const filename =
      `${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || specId}.md`
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handlePrint = () => {
    if (!markdownRef.current) return
    printSpecDocument({
      title,
      htmlContent: markdownRef.current.innerHTML,
    })
  }

  const formattedDate = new Date(updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <main className="min-h-screen w-full bg-bg-base text-text-primary">
      <div className="mx-auto w-full max-w-4xl px-6 py-10 space-y-8">
        <header className="space-y-5 border-b border-border-default pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-text-primary hover:opacity-90 transition-opacity"
            >
              <Logo size={20} className="text-accent-primary-text" />
              <span className="font-heading text-sm font-bold tracking-tight">Ghost AI</span>
            </Link>

            <div className="flex flex-wrap items-center gap-1.5">
              <EditorButton tone="surface" size="sm" onClick={handleCopy} className="text-xs px-3">
                {copied ? <Check className="h-3.5 w-3.5 text-state-success" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy MD'}</span>
              </EditorButton>
              <EditorButton tone="surface" size="icon-sm" onClick={handlePrint} aria-label="Print or save PDF" title="Print / PDF">
                <Printer className="h-3.5 w-3.5" />
              </EditorButton>
              <EditorButton tone="surface" size="icon-sm" onClick={handleDownload} aria-label="Download Markdown" title="Download .md">
                <Download className="h-3.5 w-3.5" />
              </EditorButton>
              <Link
                href={`/editor/${roomId}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-accent-primary px-3 text-xs font-medium text-primary-foreground transition-all hover:brightness-110"
              >
                <span>Open canvas</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="font-medium text-text-secondary">{projectName}</span>
              <span>·</span>
              <span>Updated {formattedDate}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                {publicAccess === 'VIEW_ONLY' ? (
                  <>
                    <Globe className="h-3 w-3 text-accent-primary-text" />
                    <span>Public view-only</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-text-faint" />
                    <span>Private workspace</span>
                  </>
                )}
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
              {title}
            </h1>
          </div>
        </header>

        <article
          ref={markdownRef}
          data-selectable="true"
          className="max-w-none font-sans pb-16"
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={SPEC_MARKDOWN_COMPONENTS}>
            {markdown}
          </ReactMarkdown>
        </article>
      </div>
    </main>
  )
}
