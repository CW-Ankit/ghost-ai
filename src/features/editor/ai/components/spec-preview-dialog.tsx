'use client'

import React, { useDeferredValue, useEffect, useRef, useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Bold,
  Check,
  Code,
  Columns2,
  Copy,
  Download,
  Eye,
  Heading2,
  Italic,
  List,
  Loader2,
  Pencil,
  Printer,
  Quote,
  Save,
  Table,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/ui/editor-button'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { cn } from '@/lib/utils'
import type { Id } from '@/convex/_generated/dataModel'
import type { PreviewSpecState } from '@/features/editor/ai/lib/ai-catalog'

const MarkdownPreviewPane = React.memo(function MarkdownPreviewPane({
  content,
  specMarkdownRef,
}: {
  content: string
  specMarkdownRef: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <GhostScrollArea
      orientation="vertical"
      className="min-h-0 rounded-2xl bg-bg-surface/60 px-4"
      viewportClassName="py-3 pr-2"
    >
      <article ref={specMarkdownRef} data-selectable="true" className="max-w-none font-sans">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
          {content}
        </ReactMarkdown>
      </article>
    </GhostScrollArea>
  )
})

type ViewerMode = 'preview' | 'edit' | 'split'

interface SpecPreviewDialogProps {
  previewSpec: PreviewSpecState | null
  isLoadingPreview: boolean
  isSavingSpec: boolean
  copiedSpec: boolean
  isReadOnly: boolean
  specMarkdownRef: React.RefObject<HTMLDivElement | null>
  onClose: () => void
  onCopyMarkdown: () => void
  onPrintSpec: () => void
  onDownloadSpec: (spec: { _id: Id<'specs'>; title: string; filePath: string }) => void
  onSaveSpec: (specId: Id<'specs'>, title: string, content: string) => Promise<boolean>
}

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="font-heading text-xl font-semibold tracking-tight text-text-primary pb-2.5 mb-4 border-b border-border-default">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-heading text-base font-semibold tracking-tight text-text-primary mt-6 mb-2.5 pb-1.5 border-b border-border-default/70">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-heading text-sm font-semibold text-accent-primary-text mt-4 mb-2">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mt-3 mb-1.5">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="text-[13px] leading-relaxed text-text-secondary my-2.5">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1.5 my-2.5 text-[13px] text-text-secondary">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1.5 my-2.5 text-[13px] text-text-secondary">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 rounded-xl border border-accent-primary-text/30 bg-accent-primary/15 px-4 py-2.5 text-[13px] text-text-secondary [&>p]:my-1">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-5 border-border-default" />,
  strong: ({ children }) => (
    <strong className="font-semibold text-text-primary">{children}</strong>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent-primary-text underline underline-offset-2 hover:opacity-85"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-border-default bg-bg-base/70">
      <table className="w-full border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-bg-elevated text-[11px] uppercase tracking-wider text-text-primary border-b border-border-default">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-border-default/60">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-white/[0.025]">{children}</tr>
  ),
  th: ({ style, children }) => (
    <th
      style={style}
      className="px-3.5 py-2.5 font-semibold text-text-primary whitespace-nowrap align-top"
    >
      {children}
    </th>
  ),
  td: ({ style, children }) => (
    <td style={style} className="px-3.5 py-2.5 text-text-secondary align-top leading-relaxed">
      {children}
    </td>
  ),
  pre: ({ children }) => (
    <pre className="my-3.5 overflow-x-auto rounded-xl bg-bg-base/80 p-3.5 font-mono text-xs leading-relaxed text-text-primary">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock = Boolean(className) || String(children).includes('\n')
    if (isBlock) {
      return (
        <code className={cn('font-mono text-xs text-text-primary', className)} {...props}>
          {children}
        </code>
      )
    }
    return (
      <code
        className="rounded-md bg-bg-subtle px-1.5 py-0.5 font-mono text-[11.5px] text-accent-primary-text"
        {...props}
      >
        {children}
      </code>
    )
  },
  input: ({ type, checked }) => {
    if (type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={Boolean(checked)}
          readOnly
          className="mr-2 h-3.5 w-3.5 rounded border-border-subtle accent-accent-primary align-middle"
        />
      )
    }
    return null
  },
}

interface MarkdownSnippetAction {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  apply: (selected: string) => { text: string; cursorOffset?: number }
}

const FORMAT_ACTIONS: MarkdownSnippetAction[] = [
  {
    id: 'heading',
    label: 'Heading',
    icon: Heading2,
    apply: (s) => ({ text: `\n## ${s || 'Section Title'}\n` }),
  },
  {
    id: 'bold',
    label: 'Bold',
    icon: Bold,
    apply: (s) => ({ text: `**${s || 'bold text'}**` }),
  },
  {
    id: 'italic',
    label: 'Italic',
    icon: Italic,
    apply: (s) => ({ text: `*${s || 'italic text'}*` }),
  },
  {
    id: 'code',
    label: 'Code block',
    icon: Code,
    apply: (s) => ({
      text: s.includes('\n') ? `\n\`\`\`\n${s}\n\`\`\`\n` : `\`${s || 'code'}\``,
    }),
  },
  {
    id: 'list',
    label: 'List',
    icon: List,
    apply: (s) => ({ text: `\n- ${s || 'List item'}\n` }),
  },
  {
    id: 'quote',
    label: 'Callout',
    icon: Quote,
    apply: (s) => ({ text: `\n> ${s || 'Architecture note'}\n` }),
  },
  {
    id: 'table',
    label: 'Table',
    icon: Table,
    apply: () => ({
      text: '\n| Column A | Column B | Notes |\n| :--- | :--- | :--- |\n| Value 1 | Value 2 | Details |\n',
    }),
  },
]

export function SpecPreviewDialog({
  previewSpec,
  isLoadingPreview,
  isSavingSpec,
  copiedSpec,
  isReadOnly,
  specMarkdownRef,
  onClose,
  onCopyMarkdown,
  onPrintSpec,
  onDownloadSpec,
  onSaveSpec,
}: SpecPreviewDialogProps) {
  const [mode, setMode] = useState<ViewerMode>('preview')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const deferredDraftContent = useDeferredValue(draftContent)
  const [syncedSpecKey, setSyncedSpecKey] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const currentSpecKey = previewSpec ? `${previewSpec._id}:${previewSpec.content}` : null
  if (!previewSpec && syncedSpecKey !== null) {
    setSyncedSpecKey(null)
    if (mode !== 'preview') setMode('preview')
  } else if (currentSpecKey && currentSpecKey !== syncedSpecKey && !isLoadingPreview) {
    setSyncedSpecKey(currentSpecKey)
    setDraftTitle(previewSpec?.title || '')
    setDraftContent(previewSpec?.content || '')
  }

  useEffect(() => {
    if ((mode === 'edit' || mode === 'split') && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [mode])

  const isDirty = Boolean(
    previewSpec &&
      (draftTitle.trim() !== previewSpec.title.trim() || draftContent !== previewSpec.content)
  )

  const handleInsertSnippet = (action: MarkdownSnippetAction) => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart ?? draftContent.length
    const end = el.selectionEnd ?? draftContent.length
    const selected = draftContent.slice(start, end)
    const { text } = action.apply(selected)
    const next = draftContent.slice(0, start) + text + draftContent.slice(end)
    setDraftContent(next)
    requestAnimationFrame(() => {
      el.focus()
      const nextPos = start + text.length
      el.setSelectionRange(nextPos, nextPos)
    })
  }

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      const next = draftContent.slice(0, start) + '  ' + draftContent.slice(end)
      setDraftContent(next)
      requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2)
      })
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (previewSpec && isDirty && !isSavingSpec) {
        void onSaveSpec(previewSpec._id, draftTitle, draftContent)
      }
    }
  }

  const activeMarkdown = mode === 'preview' ? previewSpec?.content || '' : draftContent

  return (
    <Dialog open={Boolean(previewSpec)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton
        className={cn(
          'h-[84vh] max-h-[84vh] overflow-hidden transition-[max-width] duration-200',
          mode === 'split'
            ? 'sm:max-w-5xl max-w-5xl'
            : 'sm:max-w-3xl max-w-3xl'
        )}
      >
        <DialogHeader className="pb-2 pr-8 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {mode === 'edit' || mode === 'split' ? (
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  aria-label="Specification title"
                  placeholder="Specification title"
                  className="w-full rounded-xl bg-bg-base/80 border border-border-default px-3 py-1.5 text-sm font-semibold font-heading text-text-primary outline-none focus:border-accent-primary-text"
                />
              ) : (
                <>
                  <DialogTitle className="text-base font-semibold font-heading truncate">
                    {previewSpec?.title || 'System Architecture Specification'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-text-muted mt-0.5">
                    Markdown technical specification
                  </DialogDescription>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {!isReadOnly && previewSpec && !isLoadingPreview && (
                <div
                  role="tablist"
                  aria-label="Specification view mode"
                  className="inline-flex items-center gap-0.5 rounded-xl bg-bg-base/80 p-0.5 mr-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'preview'}
                    onClick={() => setMode('preview')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      mode === 'preview'
                        ? 'bg-bg-elevated text-text-primary'
                        : 'text-text-muted hover:text-text-primary'
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'edit'}
                    onClick={() => setMode('edit')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      mode === 'edit'
                        ? 'bg-bg-elevated text-text-primary'
                        : 'text-text-muted hover:text-text-primary'
                    )}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'split'}
                    onClick={() => setMode('split')}
                    className={cn(
                      'hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      mode === 'split'
                        ? 'bg-bg-elevated text-text-primary'
                        : 'text-text-muted hover:text-text-primary'
                    )}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span>Split</span>
                  </button>
                </div>
              )}

              {(mode === 'edit' || mode === 'split') && previewSpec && (
                <EditorButton
                  tone="primary"
                  size="sm"
                  disabled={!isDirty || isSavingSpec || !draftTitle.trim()}
                  onClick={async () => {
                    const saved = await onSaveSpec(previewSpec._id, draftTitle, draftContent)
                    if (saved && mode === 'edit') setMode('preview')
                  }}
                  className="text-xs px-3"
                >
                  {isSavingSpec ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{isSavingSpec ? 'Saving...' : 'Save'}</span>
                </EditorButton>
              )}

              <EditorButton
                tone="socket"
                size="icon-md"
                onClick={onCopyMarkdown}
                aria-label={copiedSpec ? 'Copied Markdown' : 'Copy Markdown'}
                title="Copy Markdown source"
              >
                {copiedSpec ? (
                  <Check className="h-3.5 w-3.5 text-state-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </EditorButton>

              {previewSpec && (
                <>
                  <EditorButton
                    tone="socket"
                    size="icon-md"
                    onClick={onPrintSpec}
                    aria-label="Print or export PDF"
                    title="Export as PDF or print"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </EditorButton>

                  <EditorButton
                    tone="primarySoft"
                    size="icon-md"
                    onClick={() => onDownloadSpec(previewSpec)}
                    aria-label="Download Markdown file"
                    title="Download Markdown file"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </EditorButton>
                </>
              )}
            </div>
          </div>
        </DialogHeader>

        {isLoadingPreview ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-text-muted">
            <Loader2 className="h-6 w-6 animate-spin text-accent-primary-text" />
            <p className="text-xs">Loading specification...</p>
          </div>
        ) : mode === 'preview' ? (
          <GhostScrollArea
            orientation="vertical"
            className="flex-1 min-h-0"
            viewportClassName="py-2 pr-3"
          >
            <article ref={specMarkdownRef} data-selectable="true" className="max-w-none font-sans">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                {activeMarkdown}
              </ReactMarkdown>
            </article>
          </GhostScrollArea>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            {/* Compact Markdown Formatting Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg-base/75 px-2.5 py-1.5 shrink-0">
              <div className="flex flex-wrap items-center gap-1">
                {FORMAT_ACTIONS.map((action) => {
                  const Icon = action.icon
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => handleInsertSnippet(action)}
                      title={action.label}
                      aria-label={action.label}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-text-secondary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">{action.label}</span>
                    </button>
                  )
                })}
              </div>
              <span className="text-[11px] text-text-muted font-mono">
                {isDirty ? 'Unsaved changes · Ctrl+S' : 'Saved'}
              </span>
            </div>

            <div
              className={cn(
                'flex-1 min-h-0 grid gap-3 overflow-hidden',
                mode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              )}
            >
              <div className="flex flex-col min-h-0 rounded-2xl bg-bg-base/80 overflow-hidden">
                <textarea
                  ref={textareaRef}
                  data-selectable="true"
                  aria-label="Markdown specification source"
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  spellCheck={false}
                  className="flex-1 w-full resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-text-primary outline-none placeholder:text-text-faint"
                  placeholder="# Architecture Specification..."
                />
              </div>

              {mode === 'split' && (
                <MarkdownPreviewPane
                  content={deferredDraftContent}
                  specMarkdownRef={specMarkdownRef}
                />
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
