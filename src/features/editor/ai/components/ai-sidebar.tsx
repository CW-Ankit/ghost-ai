'use client'

import React from 'react'
import {
  X,
  FileText,
  Download,
  ArrowRight,
  Clock,
  CheckCircle2,
  FileCode2,
  Trash2,
  Eye,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  Printer,
  RotateCcw,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'
import { GhostArchitectIdle, GhostThinking } from '@/components/illustrations'
import {
  ARCHITECT_COMMANDS,
  ARCHITECT_SOURCES,
  EFFORT_LEVELS,
  REFINEMENT_PROMPTS,
  STARTER_PROMPTS,
} from '@/features/editor/ai/lib/ai-catalog'
import { useAiArchitectSession } from '@/features/editor/ai/hooks/use-ai-architect'
import PromptBar from './prompt-bar'
import StatusMark from './status-mark'
import ThoughtLine from './thought-line'

interface AISidebarProps {
  isOpen: boolean
  onClose: () => void
  projectId?: string
  isReadOnly?: boolean
}

export function AISidebar({ isOpen, onClose, projectId, isReadOnly = false }: AISidebarProps) {
  const {
    messages,
    setMessages,
    activeTab,
    setActiveTab,
    isGeneratingDesign,
    isGeneratingSpec,
    liveSteps,
    previewSpec,
    setPreviewSpec,
    isLoadingPreview,
    copiedSpec,
    messagesEndRef,
    specMarkdownRef,
    fileInputRef,
    availableModels,
    preferredDefaultModel,
    preferredDefaultEffort,
    selectedCount,
    isSomeoneElseThinking,
    collaboratorThinkingName,
    specs,
    isSpecsLoading,
    nodeCount,
    hasCanvasNodes,
    canDeleteSpecs,
    handleAttachFile,
    handleFileInputChange,
    handleStopGeneration,
    handleGenerateSpec,
    handleSendMessage,
    handleOpenSpecPreview,
    handleDownloadSpec,
    handleDeleteSpec,
    handleCopyMarkdown,
    handlePrintSpec,
  } = useAiArchitectSession({ projectId, isReadOnly })

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.txt,.json,.yaml,.yml"
        className="hidden"
        onChange={handleFileInputChange}
      />

      <aside
        className={cn(
          'h-full bg-bg-surface/95 backdrop-blur-xl shadow-2xl transition-all duration-300 ease-in-out overflow-hidden flex flex-col z-30 flex-shrink-0',
          isOpen ? 'w-[420px]' : 'w-0'
        )}
        aria-label="AI Workspace"
      >
        <div className="w-[420px] h-full flex flex-col overflow-hidden">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex-1 flex flex-col overflow-hidden p-3"
          >
            {/* Header with Architect / Specs toggle & actions */}
            <div className="flex items-center justify-between gap-2 pb-2 flex-shrink-0">
              <TabsList className="grid grid-cols-2 bg-bg-subtle/80 p-1 rounded-xl flex-1">
                <TabsTrigger
                  value="architect"
                  className="text-xs font-medium rounded-lg data-active:bg-bg-elevated data-active:text-text-primary data-active:shadow-sm"
                >
                  Architect
                </TabsTrigger>
                <TabsTrigger
                  value="specs"
                  className="text-xs font-medium rounded-lg data-active:bg-bg-elevated data-active:text-text-primary data-active:shadow-sm"
                >
                  Specs{specs.length > 0 ? ` (${specs.length})` : ''}
                </TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-1 flex-shrink-0">
                {messages.length > 0 && (
                  <EditorButton
                    tone="ghost3d"
                    size="icon"
                    onClick={() => setMessages([])}
                    aria-label="Clear conversation"
                    title="Clear conversation"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </EditorButton>
                )}
                <EditorButton
                  tone="socket"
                  size="icon"
                  onClick={onClose}
                  aria-label="Close AI workspace"
                >
                  <X className="h-4 w-4" />
                </EditorButton>
              </div>
            </div>

            {/* AI Architect Tab Content */}
            <TabsContent
              value="architect"
              className="flex-1 flex flex-col overflow-hidden mt-3 p-0 data-active:flex"
            >
              {isReadOnly && (
                <div className="flex items-center gap-2 p-2.5 mx-1 mb-2 rounded-xl bg-accent-primary-dim/60 border border-accent-primary/40 text-xs text-text-secondary select-none">
                  <Eye className="h-4 w-4 text-accent-primary shrink-0" />
                  <span>View only. AI edits are disabled.</span>
                </div>
              )}

              {isSomeoneElseThinking && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 mx-1 mb-2 rounded-xl bg-accent-ai/10 border border-accent-ai/30 text-xs text-accent-ai-text select-none">
                  <GhostThinking width={36} theme="dark" className="shrink-0" />
                  <span>{collaboratorThinkingName} is generating...</span>
                </div>
              )}

              <GhostScrollArea
                orientation="vertical"
                className="flex-1 min-h-0"
                viewportClassName="pr-1.5 space-y-4"
              >
                {messages.length === 0 && !isGeneratingDesign ? (
                  <div className="h-full flex flex-col justify-between py-2">
                    <div className="flex flex-col items-center text-center px-2 pt-2">
                      <div className="mb-2 select-none">
                        <GhostArchitectIdle size={136} theme="dark" />
                      </div>
                      <h3 className="text-sm font-semibold text-text-primary font-heading">
                        Describe a system
                      </h3>
                      <p className="text-xs text-text-muted mt-1 max-w-[280px] leading-relaxed">
                        NVIDIA NIM uses canvas tools to build, wire, style, and layout your
                        architecture.
                      </p>
                    </div>

                    <div className="space-y-2 mt-4">
                      <div className="text-[11px] font-medium text-text-faint uppercase tracking-wider px-1">
                        {hasCanvasNodes ? 'Refine this diagram' : 'Try a prompt'}
                      </div>
                      <div className="flex flex-col gap-2">
                        {(hasCanvasNodes ? REFINEMENT_PROMPTS : STARTER_PROMPTS).map((item, idx) => {
                          const Icon = item.icon
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={isReadOnly}
                              onClick={() => handleSendMessage(item.prompt)}
                              className={cn(
                                editorButtonClass({ tone: 'surface', size: 'md' }),
                                'group h-auto w-full justify-between p-2.5 text-left text-xs font-normal whitespace-normal rounded-xl',
                                isReadOnly ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="p-1.5 rounded-lg bg-bg-surface border border-border-subtle group-hover:border-accent-ai/30 group-hover:text-accent-ai-text text-text-muted transition-colors">
                                  <Icon className="h-3.5 w-3.5" />
                                </div>
                                <span className="font-medium text-text-secondary group-hover:text-text-primary transition-colors">
                                  {item.label}
                                </span>
                              </div>
                              <ArrowRight className="h-3 w-3 text-text-faint group-hover:text-accent-ai-text group-hover:translate-x-0.5 transition-all" />
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3.5 py-2">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex flex-col gap-1.5',
                          msg.sender === 'user'
                            ? 'ml-auto items-end max-w-[86%]'
                            : 'mr-auto items-start w-full'
                        )}
                      >
                        {msg.sender === 'user' ? (
                          <>
                            <div className="rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed bg-accent-primary-dim text-text-primary">
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div className="flex flex-wrap gap-1 mb-1.5">
                                  {msg.attachments.map((file) => (
                                    <span
                                      key={file}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-bg-surface/70 text-[10px] text-text-secondary"
                                    >
                                      <FileText className="h-2.5 w-2.5 text-accent-primary" />
                                      {file}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {msg.content}
                            </div>
                            <div className="text-[10px] text-text-faint px-1 flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" />
                              <span>{msg.timestamp}</span>
                            </div>
                          </>
                        ) : (
                          <div
                            className={cn(
                              'w-full rounded-2xl rounded-tl-sm px-2 py-2 text-xs leading-relaxed space-y-2.5',
                              msg.isError
                                ? 'bg-state-error/10 px-3.5 py-3 text-state-error'
                                : 'bg-transparent text-text-secondary'
                            )}
                          >
                            {!msg.isError && (
                              <ThoughtLine
                                working={false}
                                elapsed={msg.elapsedSeconds}
                                doneLabel="Architected in"
                                steps={msg.steps?.map((s) => s.label) || []}
                                collapsible
                                collapseOnSettle
                                glyph="sparkle"
                                glyphColor="var(--accent-ai-text)"
                                color="var(--text-secondary)"
                                fontSize={12}
                              />
                            )}

                            {msg.isError ? (
                              <p className="text-xs leading-relaxed">{msg.content}</p>
                            ) : (
                              <div className="text-xs text-text-primary leading-relaxed space-y-2 break-words [&>h1]:text-sm [&>h1]:font-semibold [&>h1]:text-text-primary [&>h1]:pt-1 [&>h2]:text-[13px] [&>h2]:font-semibold [&>h2]:text-text-primary [&>h2]:pt-1 [&>h3]:text-xs [&>h3]:font-semibold [&>h3]:text-accent-primary [&>h3]:pt-1 [&>p]:leading-relaxed [&>ul]:list-disc [&>ul]:pl-4 [&>ul]:space-y-1 [&>ol]:list-decimal [&>ol]:pl-4 [&>ol]:space-y-1 [&>hr]:border-border-subtle [&>hr]:my-2 [&>blockquote]:border-l-2 [&>blockquote]:border-accent-primary/50 [&>blockquote]:pl-2.5 [&>blockquote]:text-text-muted [&>pre]:overflow-x-auto [&>pre]:rounded-lg [&>pre]:bg-bg-base/80 [&>pre]:border [&>pre]:border-border-subtle [&>pre]:p-2.5 [&>pre]:font-mono [&>pre]:text-[11px] [&_code]:rounded [&_code]:bg-bg-subtle/80 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-accent-primary [&_strong]:font-semibold [&_strong]:text-text-primary">
                                <ReactMarkdown>{msg.content}</ReactMarkdown>
                              </div>
                            )}

                            {msg.steps && msg.steps.length > 0 && (
                              <div className="flex flex-col gap-1.5 pt-1">
                                {msg.steps.map((step) => (
                                  <StatusMark
                                    key={step.id}
                                    status={step.status}
                                    label={step.label}
                                    size={14}
                                    fontSize={11}
                                    strike={false}
                                    color="var(--text-muted)"
                                    doneColor="var(--state-success)"
                                    errorColor="var(--state-error)"
                                  />
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] text-text-faint">
                              <div className="flex items-center gap-1.5">
                                {msg.modelName && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-bg-subtle/70 text-text-muted">
                                    {msg.modelName}
                                  </span>
                                )}
                                {msg.effort && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-bg-subtle/70 text-text-muted">
                                    {msg.effort}
                                  </span>
                                )}
                                {msg.diffStats &&
                                  (msg.diffStats.added > 0 || msg.diffStats.modified > 0) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-accent-ai/15 text-accent-ai-text">
                                      +{msg.diffStats.added} · ~{msg.diffStats.modified}
                                    </span>
                                  )}
                              </div>
                              <span className="flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" />
                                {msg.timestamp}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {isGeneratingDesign && (
                      <div className="w-full px-2 py-2 space-y-2.5">
                        <ThoughtLine
                          working
                          steps={liveSteps}
                          label="Architecting with NVIDIA NIM…"
                          glyph="sparkle"
                          glyphColor="var(--accent-ai-text)"
                          color="var(--text-primary)"
                          fontSize={13}
                          collapsible={false}
                        />
                        <StatusMark
                          status="running"
                          label="Executing canvas tools"
                          size={15}
                          fontSize={12}
                          color="var(--accent-ai-text)"
                        />
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                )}
              </GhostScrollArea>

              {/* PromptBar Dock */}
              <div className="mt-2 flex-shrink-0">
                {isReadOnly ? (
                  <div className="rounded-2xl bg-bg-elevated p-3 text-xs text-text-muted">
                    This room is view-only. Ask the owner for edit access to prompt AI Architect.
                  </div>
                ) : (
                  <PromptBar
                    placeholder={
                      isSomeoneElseThinking
                        ? `Waiting for ${collaboratorThinkingName}...`
                        : selectedCount > 0
                          ? `Ask AI about ${selectedCount} selected ${selectedCount === 1 ? 'item' : 'items'}...`
                          : hasCanvasNodes
                            ? 'Refine architecture or type / for tools...'
                            : 'Describe the system you want to build...'
                    }
                    sources={ARCHITECT_SOURCES}
                    commands={ARCHITECT_COMMANDS}
                    models={availableModels}
                    defaultModel={preferredDefaultModel}
                    efforts={EFFORT_LEVELS}
                    defaultEffort={preferredDefaultEffort}
                    busy={isGeneratingDesign}
                    onSend={handleSendMessage}
                    onStop={handleStopGeneration}
                    onAttach={handleAttachFile}
                    background="var(--bg-elevated)"
                    color="var(--text-primary)"
                    menuBackground="var(--bg-subtle)"
                    sparkColor="var(--accent-ai-text)"
                    sparkBoost={1}
                    width={396}
                    radius={16}
                    maxRows={5}
                  />
                )}
              </div>
            </TabsContent>

            {/* Specs Tab Content */}
            <TabsContent
              value="specs"
              className="flex-1 flex flex-col overflow-hidden mt-3 p-0 data-active:flex"
            >
              <GhostScrollArea
                orientation="vertical"
                className="flex-1 min-h-0"
                viewportClassName="pr-1.5"
              >
                <div className="space-y-4 py-1">
                  <div className="p-3.5 rounded-2xl bg-bg-subtle border border-border-subtle flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-text-primary font-heading flex items-center gap-1.5">
                          <FileCode2 className="h-4 w-4 text-accent-primary" />
                          Specification Generator
                        </h4>
                        <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                          Synthesize a production Markdown spec from {nodeCount} canvas nodes.
                        </p>
                      </div>
                      {isGeneratingSpec && (
                        <StatusMark status="running" size={18} color="var(--accent-primary)" />
                      )}
                    </div>

                    <EditorButton
                      tone="ai"
                      size="sm"
                      onClick={() => handleGenerateSpec()}
                      disabled={
                        isGeneratingSpec ||
                        isSomeoneElseThinking ||
                        !hasCanvasNodes ||
                        isReadOnly
                      }
                      className="w-full"
                      title={
                        isReadOnly
                          ? 'You need edit access to generate a spec.'
                          : `Generate a spec from ${nodeCount} nodes.`
                      }
                    >
                      {isGeneratingSpec ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Drafting specification...</span>
                        </>
                      ) : isSomeoneElseThinking ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{collaboratorThinkingName} is generating...</span>
                        </>
                      ) : (
                        <span>{isReadOnly ? 'View only' : 'Generate spec'}</span>
                      )}
                    </EditorButton>

                    {!hasCanvasNodes && (
                      <div className="flex items-center gap-1.5 text-[10px] text-state-warning">
                        <AlertTriangle className="h-3 w-3 flex-shrink-0" />
                        <span>Add a node before generating a spec.</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-text-faint uppercase tracking-wider px-1 flex items-center justify-between">
                      <span>Specs</span>
                      {!isSpecsLoading && (
                        <span className="text-[10px] lowercase font-normal">{specs.length}</span>
                      )}
                    </div>

                    {isSpecsLoading ? (
                      <div className="flex flex-col gap-2.5">
                        {[0, 1, 2].map((index) => (
                          <div
                            key={index}
                            className="rounded-2xl bg-bg-elevated border border-border-default p-3.5 flex items-center gap-2.5 animate-pulse"
                          >
                            <div className="h-8 w-8 rounded-xl bg-bg-subtle flex-shrink-0" />
                            <div className="flex-1 space-y-1.5">
                              <div className="h-2.5 w-2/3 rounded-md bg-bg-subtle" />
                              <div className="h-2 w-1/3 rounded-md bg-bg-subtle" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : specs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                        <EmptyStateIllustration type="specs" className="mb-5" />
                        <p className="text-xs font-semibold text-text-primary">No specs yet.</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {specs.map((spec) => (
                          <div
                            key={spec._id}
                            className="rounded-2xl bg-bg-elevated border border-border-default p-3.5 flex flex-col gap-3 transition-colors hover:border-border-subtle shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-2 rounded-xl bg-bg-subtle border border-border-subtle text-accent-primary flex-shrink-0">
                                  <FileText className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <h5 className="text-xs font-semibold text-text-primary leading-tight truncate">
                                    {spec.title}
                                  </h5>
                                  <span className="text-[10px] text-text-muted flex items-center gap-1 mt-0.5">
                                    <CheckCircle2 className="h-2.5 w-2.5 text-state-success" />
                                    {new Date(spec.createdAt).toLocaleDateString(undefined, {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                              </div>

                              {canDeleteSpecs && (
                                <EditorButton
                                  tone="ghost3d"
                                  size="icon-sm"
                                  onClick={() => handleDeleteSpec(spec._id)}
                                  className="h-6 w-6 text-text-muted hover:text-state-error flex-shrink-0"
                                  aria-label="Delete specification"
                                  title="Delete specification"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </EditorButton>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border-subtle/50">
                              <EditorButton
                                tone="surface"
                                size="icon-md"
                                onClick={() => handleOpenSpecPreview(spec)}
                                aria-label="View specification"
                                title="View specification"
                              >
                                <Eye className="h-3 w-3" />
                              </EditorButton>

                              <EditorButton
                                tone="primarySoft"
                                size="icon-md"
                                onClick={() => handleDownloadSpec(spec)}
                                aria-label="Download specification"
                                title="Download specification"
                              >
                                <Download className="h-3 w-3" />
                              </EditorButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </GhostScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </aside>

      {/* Markdown Spec Preview Dialog */}
      <Dialog open={!!previewSpec} onOpenChange={(open) => !open && setPreviewSpec(null)}>
        <DialogContent
          showCloseButton
          className="sm:max-w-3xl max-w-3xl h-[82vh] max-h-[82vh] overflow-hidden"
        >
          <DialogHeader className="pb-3 border-b border-white/[0.06] pr-8 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="text-base font-semibold font-heading truncate">
                  {previewSpec?.title || 'System Architecture Specification'}
                </DialogTitle>
                <DialogDescription className="text-xs text-text-muted mt-0.5">
                  Generated Markdown specification artifact
                </DialogDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <EditorButton
                  tone="socket"
                  size="icon-md"
                  onClick={handleCopyMarkdown}
                  aria-label={copiedSpec ? 'Copied Markdown' : 'Copy Markdown'}
                  title="Copy Markdown source to clipboard"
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
                      onClick={handlePrintSpec}
                      aria-label="Print or export PDF"
                      title="Export as PDF or print specification"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </EditorButton>

                    <EditorButton
                      tone="primarySoft"
                      size="icon-md"
                      onClick={() => handleDownloadSpec(previewSpec)}
                      aria-label="Download Markdown file"
                      title="Download raw Markdown file"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </EditorButton>
                  </>
                )}
              </div>
            </div>
          </DialogHeader>

          <GhostScrollArea
            orientation="vertical"
            className="flex-1 min-h-0"
            viewportClassName="py-2 pr-2"
          >
            {isLoadingPreview ? (
              <div className="h-64 flex flex-col items-center justify-center gap-2 text-text-muted">
                <Loader2 className="h-6 w-6 animate-spin text-accent-primary" />
                <p className="text-xs">Loading spec...</p>
              </div>
            ) : (
              <div
                ref={specMarkdownRef}
                data-selectable="true"
                className="prose prose-invert prose-sm max-w-none text-text-secondary leading-relaxed space-y-4 font-sans [&>h1]:text-lg [&>h1]:font-semibold [&>h1]:text-text-primary [&>h1]:font-heading [&>h2]:text-sm [&>h2]:font-semibold [&>h2]:text-text-primary [&>h2]:mt-4 [&>h2]:font-heading [&>h3]:text-xs [&>h3]:font-semibold [&>h3]:text-accent-ai-text [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&>p]:text-xs [&>li]:text-xs [&>table]:w-full [&>table]:text-xs [&>table]:border-collapse [&>th]:border-b [&>th]:border-border-default [&>th]:pb-1 [&>td]:py-1 [&>td]:border-b [&>td]:border-border-subtle"
              >
                <ReactMarkdown>{previewSpec?.content || ''}</ReactMarkdown>
              </div>
            )}
          </GhostScrollArea>
        </DialogContent>
      </Dialog>
    </>
  )
}
