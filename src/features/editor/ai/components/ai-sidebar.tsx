'use client'

import React from 'react'
import {
  X,
  FileText,
  Download,
  Clock,
  Trash2,
  Eye,
  AlertTriangle,
  Loader2,
  RotateCcw,
  LayoutTemplate,
  Link2,
} from 'lucide-react'
import { toast } from 'sonner'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'
import { Skeleton } from '@/components/layouts/loading-skeleton'
import { GhostArchitectIdle, GhostThinking } from '@/components/illustrations'
import {
  ARCHITECT_COMMANDS,
  ARCHITECT_SOURCES,
  DEFAULT_SPEC_TEMPLATE_KEY,
  EFFORT_LEVELS,
  REFINEMENT_PROMPTS,
  SPEC_PROMPT_TEMPLATES,
  SPEC_SOURCES,
  STARTER_PROMPTS,
} from '@/features/editor/ai/lib/ai-catalog'
import { useAiArchitectSession } from '@/features/editor/ai/hooks/use-ai-architect'
import { PLAN_CONFIGS, formatTokenBudget, type PlanId } from '@/convex/lib/plans'
import PromptBar from './prompt-bar'
import StatusMark from './status-mark'
import ThoughtLine from './thought-line'
import { WaitlistDialog } from '@/components/layouts/waitlist-dialog'
import { SpecPreviewDialog } from './spec-preview-dialog'

interface QuotaRingData {
  plan: PlanId
  usage: {
    designRuns: number
    specRuns: number
    tokensUsed: number
  }
  limits: {
    maxDesignRunsPerDay: number
    maxSpecRunsPerDay: number
    maxTokensPerDay: number
  }
  globalFreeExhausted: boolean
}

function getUsageColor(ratio: number, exhausted: boolean): string {
  if (exhausted || ratio >= 1) return 'var(--state-error)'
  if (ratio >= 0.75) return 'var(--state-warning)'
  return 'var(--accent-primary)'
}

function UsageMetricRow({
  label,
  value,
  max,
  display,
}: {
  label: string
  value: number
  max: number
  display: string
}) {
  const ratio = Math.min(1, value / Math.max(1, max))
  const barColor = getUsageColor(ratio, false)

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-text-muted">{label}</span>
        <span className="font-mono text-[10px] tabular-nums text-text-secondary">{display}</span>
      </div>
      <div className="h-1 w-full rounded-sm bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-sm transition-all duration-300"
          style={{ width: `${Math.round(ratio * 100)}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  )
}

function UsageRing({
  quota,
  focusKind,
  onRequestWaitlist,
}: {
  quota: QuotaRingData
  focusKind: 'design' | 'spec'
  onRequestWaitlist: (source: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  const designRatio = quota.usage.designRuns / Math.max(1, quota.limits.maxDesignRunsPerDay)
  const specRatio = quota.usage.specRuns / Math.max(1, quota.limits.maxSpecRunsPerDay)
  const tokenRatio = quota.usage.tokensUsed / Math.max(1, quota.limits.maxTokensPerDay)
  const ratio = quota.globalFreeExhausted
    ? 1
    : Math.min(1, Math.max(0, focusKind === 'spec' ? specRatio : designRatio, tokenRatio))

  const size = 16
  const stroke = 2
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const dashOffset = circumference * (1 - ratio)
  const strokeColor = getUsageColor(ratio, quota.globalFreeExhausted)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Daily usage: ${Math.round(ratio * 100)}% used`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-open={open ? '' : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((prev) => !prev)
        }}
        className="inline-grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 outline-none transition-colors hover:bg-white/[0.08] focus-visible:bg-white/[0.08] data-[open]:bg-white/[0.08]"
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth={stroke}
          />
          {ratio > 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={strokeColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset,stroke] duration-300"
            />
          )}
        </svg>
      </button>

      <AnchoredPopup
        open={open}
        onOpenChange={setOpen}
        anchorRef={triggerRef}
        align="end"
        sideOffset={10}
        minWidth={228}
        maxWidth={228}
        role="dialog"
        ariaLabel="Daily usage"
        className="p-3 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-text-primary leading-tight">
              {PLAN_CONFIGS[quota.plan].name}
            </div>
            <div className="text-[10px] text-text-faint mt-0.5">Resets 00:00 UTC</div>
          </div>
          {quota.plan === 'starter' && (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onRequestWaitlist('ai_usage_ring')
              }}
              className="cursor-pointer rounded-lg bg-accent-primary-dim px-2 py-1 text-[10px] font-medium text-accent-primary-text transition-colors hover:bg-accent-primary/35"
            >
              Join waitlist
            </button>
          )}
        </div>

        <div className="rounded-xl bg-white/[0.03] p-2.5 space-y-2">
          <UsageMetricRow
            label="Designs"
            value={quota.usage.designRuns}
            max={quota.limits.maxDesignRunsPerDay}
            display={`${quota.usage.designRuns} / ${quota.limits.maxDesignRunsPerDay}`}
          />
          <UsageMetricRow
            label="Specs"
            value={quota.usage.specRuns}
            max={quota.limits.maxSpecRunsPerDay}
            display={`${quota.usage.specRuns} / ${quota.limits.maxSpecRunsPerDay}`}
          />
          <UsageMetricRow
            label="Tokens"
            value={quota.usage.tokensUsed}
            max={quota.limits.maxTokensPerDay}
            display={`${formatTokenBudget(quota.usage.tokensUsed)} / ${formatTokenBudget(quota.limits.maxTokensPerDay)}`}
          />
        </div>

        {quota.globalFreeExhausted && (
          <p className="rounded-lg bg-state-error/10 px-2 py-1.5 text-[10px] text-state-error leading-snug">
            Daily free AI capacity reached. Upgrade for uninterrupted access.
          </p>
        )}
      </AnchoredPopup>
    </>
  )
}

interface AISidebarProps {
  isOpen: boolean
  onClose: () => void
  projectId?: string
  isReadOnly?: boolean
}

export function AISidebar({ isOpen, onClose, projectId, isReadOnly = false }: AISidebarProps) {
  const [waitlistOpen, setWaitlistOpen] = React.useState(false)
  const [waitlistSource, setWaitlistSource] = React.useState('ai_sidebar')

  const openWaitlist = (source: string) => {
    setWaitlistSource(source)
    setWaitlistOpen(true)
  }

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
    isSavingSpec,
    messagesEndRef,
    specMarkdownRef,
    fileInputRef,
    availableModels,
    preferredDefaultModel,
    preferredDefaultEffort,
    quota,
    isDesignQuotaExhausted,
    isSpecQuotaExhausted,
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
    handleSaveSpecEdit,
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
                <div className="flex items-center gap-2 p-2.5 mx-1 mb-2 rounded-xl bg-white/[0.05] text-xs text-text-secondary select-none">
                  <Eye className="h-4 w-4 text-text-muted shrink-0" />
                  <span>View only. AI edits are disabled.</span>
                </div>
              )}

              {isSomeoneElseThinking && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 mx-1 mb-2 rounded-xl bg-white/[0.06] text-xs text-text-primary select-none">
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
                        Ghost AI uses canvas tools to build, wire, style, and layout your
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
                                <div className="p-1.5 rounded-lg bg-bg-surface group-hover:text-text-primary text-text-muted transition-colors">
                                  <Icon className="h-3.5 w-3.5" />
                                </div>
                                <span className="font-medium text-text-secondary group-hover:text-text-primary transition-colors">
                                  {item.label}
                                </span>
                              </div>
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
                            <div className="rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed bg-white/[0.08] text-text-primary">
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div className="flex flex-wrap gap-1 mb-1.5">
                                  {msg.attachments.map((file) => (
                                    <span
                                      key={file}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-bg-surface/70 text-[10px] text-text-secondary"
                                    >
                                      <FileText className="h-2.5 w-2.5 text-text-muted" />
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
                                glyphColor="var(--text-secondary)"
                                color="var(--text-secondary)"
                                fontSize={12}
                              />
                            )}

                            {msg.isError ? (
                              <p className="text-xs leading-relaxed">{msg.content}</p>
                            ) : (
                              <div className="text-xs text-text-primary leading-relaxed space-y-2 break-words [&>h1]:text-sm [&>h1]:font-semibold [&>h1]:text-text-primary [&>h1]:pt-1 [&>h2]:text-[13px] [&>h2]:font-semibold [&>h2]:text-text-primary [&>h2]:pt-1 [&>h3]:text-xs [&>h3]:font-semibold [&>h3]:text-text-primary [&>h3]:pt-1 [&>p]:leading-relaxed [&>ul]:list-disc [&>ul]:pl-4 [&>ul]:space-y-1 [&>ol]:list-decimal [&>ol]:pl-4 [&>ol]:space-y-1 [&>hr]:border-border-subtle [&>hr]:my-2 [&>blockquote]:rounded-lg [&>blockquote]:bg-white/[0.04] [&>blockquote]:px-2.5 [&>blockquote]:py-1.5 [&>blockquote]:text-text-muted [&>pre]:overflow-x-auto [&>pre]:rounded-lg [&>pre]:bg-bg-base/80 [&>pre]:border [&>pre]:border-border-subtle [&>pre]:p-2.5 [&>pre]:font-mono [&>pre]:text-[11px] [&_code]:rounded [&_code]:bg-bg-subtle/80 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-text-primary [&_strong]:font-semibold [&_strong]:text-text-primary">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {msg.content}
                                </ReactMarkdown>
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
                              <div className="flex items-center gap-1.5 text-text-muted">
                                {(msg.modelName || msg.effort) && (
                                  <span>
                                    {[msg.modelName, msg.effort].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                                {msg.diffStats &&
                                  (msg.diffStats.added > 0 || msg.diffStats.modified > 0) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-text-secondary tabular-nums">
                                      +{msg.diffStats.added} · ~{msg.diffStats.modified}
                                    </span>
                                  )}
                              </div>
                              <span className="flex items-center gap-1 tabular-nums">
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
                          label="Architecting with Ghost AI…"
                          glyph="sparkle"
                          glyphColor="var(--accent-primary-text)"
                          color="var(--text-primary)"
                          fontSize={13}
                          collapsible={false}
                        />
                        <StatusMark
                          status="running"
                          label="Executing canvas tools"
                          size={15}
                          fontSize={12}
                          color="var(--accent-primary-text)"
                        />
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                )}
              </GhostScrollArea>

              {/* PromptBar Dock */}
              <div className="mt-2 flex-shrink-0 space-y-1.5">
                {!isReadOnly && quota?.plan === 'starter' && (
                  <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-text-faint">
                    <span>Chat history is session-only on Starter.</span>
                    <button
                      type="button"
                      onClick={() => openWaitlist('ai_chat_history_teaser')}
                      className="shrink-0 cursor-pointer text-text-muted underline underline-offset-2 transition-colors hover:text-text-primary"
                    >
                      Pro waitlist
                    </button>
                  </div>
                )}
                {isReadOnly ? (
                  <div className="rounded-2xl bg-bg-elevated p-3 text-xs text-text-muted">
                    This room is view-only. Ask the owner for edit access to prompt AI Architect.
                  </div>
                ) : isDesignQuotaExhausted ? (
                  <div className="rounded-2xl bg-bg-elevated p-3 flex items-center justify-between gap-3 text-xs text-text-muted">
                    <span>
                      {quota?.globalFreeExhausted
                        ? 'Daily free AI capacity reached. Resets at 00:00 UTC.'
                        : 'Daily AI design limit reached. Resets at 00:00 UTC.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openWaitlist('ai_design_quota')}
                      className="shrink-0 cursor-pointer font-medium text-accent-primary-text hover:underline"
                    >
                      Join waitlist
                    </button>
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
                    disabled={isSomeoneElseThinking && !isGeneratingDesign}
                    efforts={EFFORT_LEVELS}
                    defaultEffort={preferredDefaultEffort}
                    afterEffort={
                      quota ? (
                        <UsageRing
                          quota={quota}
                          focusKind="design"
                          onRequestWaitlist={openWaitlist}
                        />
                      ) : undefined
                    }
                    busy={isGeneratingDesign}
                    onSend={handleSendMessage}
                    onStop={handleStopGeneration}
                    onAttach={handleAttachFile}
                    background="var(--bg-elevated)"
                    color="var(--text-primary)"
                    menuBackground="var(--bg-subtle)"
                    sparkColor="var(--accent-primary-text)"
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
              {isReadOnly && (
                <div className="flex items-center gap-2 p-2.5 mx-1 mb-2 rounded-xl bg-white/[0.05] text-xs text-text-secondary select-none">
                  <Eye className="h-4 w-4 text-text-muted shrink-0" />
                  <span>View only. Spec generation and editing are disabled.</span>
                </div>
              )}

              <GhostScrollArea
                orientation="vertical"
                className="flex-1 min-h-0"
                viewportClassName="pr-1.5"
              >
                <div className="space-y-3 py-1">
                  <div className="text-[11px] font-medium text-text-faint uppercase tracking-wider px-1 flex items-center justify-between">
                    <span>Specifications</span>
                    {!isSpecsLoading && (
                      <span className="text-[10px] font-mono tabular-nums text-text-muted">
                        {specs.length} · {nodeCount} node{nodeCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>

                  {isGeneratingSpec && (
                    <div className="rounded-2xl bg-bg-elevated px-3.5 py-3 flex items-center gap-3">
                      <Loader2 className="h-4 w-4 animate-spin text-accent-primary-text shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-text-primary">
                          Generating specification…
                        </p>
                        <p className="text-[11px] text-text-muted">
                          Analyzing {nodeCount} canvas node{nodeCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>
                  )}

                  {isSomeoneElseThinking && !isGeneratingSpec && (
                    <div className="rounded-2xl bg-white/[0.06] px-3 py-2 flex items-center gap-2 text-xs text-text-primary select-none">
                      <GhostThinking width={32} theme="dark" className="shrink-0" />
                      <span>{collaboratorThinkingName} is generating...</span>
                    </div>
                  )}

                  {!hasCanvasNodes && !isGeneratingSpec && (
                    <div className="flex items-center gap-2 rounded-xl bg-state-warning/10 px-3 py-2 text-[11px] text-state-warning">
                      <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                      <span>Add at least one node to the canvas to generate a spec.</span>
                    </div>
                  )}

                  {isSpecsLoading ? (
                    <div className="flex flex-col gap-2">
                      {[0, 1, 2].map((index) => (
                        <div
                          key={index}
                          className="rounded-2xl bg-bg-elevated p-3 flex items-center gap-2.5"
                        >
                          <Skeleton className="h-8 w-8 rounded-xl shrink-0" />
                          <div className="flex-1 space-y-1.5">
                            <Skeleton className="h-3 w-2/3 rounded-md" />
                            <Skeleton className="h-2.5 w-1/3 rounded-md" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : specs.length === 0 && !isGeneratingSpec ? (
                    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                      <EmptyStateIllustration type="specs" className="mb-4" />
                      <p className="text-xs font-semibold text-text-primary">
                        No specifications yet
                      </p>
                      <p className="text-[11px] text-text-muted mt-1 max-w-[260px]">
                        Pick a template below to generate a spec.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {specs.map((spec) => (
                        <div
                          key={spec._id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenSpecPreview(spec)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              handleOpenSpecPreview(spec)
                            }
                          }}
                          title={spec.title}
                          className="rounded-2xl bg-bg-elevated p-3 flex items-center justify-between gap-2.5 transition-colors hover:bg-bg-subtle/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary-text/60 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                            <div className="p-2 rounded-xl bg-bg-subtle text-text-secondary flex-shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h5 className="text-xs font-semibold text-text-primary leading-snug truncate">
                                {spec.title}
                              </h5>
                              <span className="text-[10px] text-text-muted flex items-center gap-1 mt-0.5 tabular-nums">
                                <Clock className="h-2.5 w-2.5 text-text-faint shrink-0" />
                                {new Date(spec.updatedAt ?? spec.createdAt).toLocaleDateString(
                                  undefined,
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )}
                              </span>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <EditorButton
                              tone="surface"
                              size="icon-sm"
                              onClick={() => handleOpenSpecPreview(spec)}
                              aria-label="Preview and edit specification"
                              title="Preview & edit"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </EditorButton>

                            <EditorButton
                              tone="surface"
                              size="icon-sm"
                              onClick={async () => {
                                const url = `${window.location.origin}/spec/${spec._id}`
                                try {
                                  await navigator.clipboard.writeText(url)
                                  toast.success('Spec link copied')
                                } catch {
                                  toast.error('Could not copy link')
                                }
                              }}
                              aria-label="Copy shareable spec link"
                              title="Copy share link"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </EditorButton>

                            <EditorButton
                              tone="surface"
                              size="icon-sm"
                              onClick={() => handleDownloadSpec(spec)}
                              aria-label="Download specification"
                              title="Download Markdown"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </EditorButton>

                            {canDeleteSpecs && (
                              <EditorButton
                                tone="ghost3d"
                                size="icon-sm"
                                onClick={() => handleDeleteSpec(spec._id)}
                                className="text-text-muted hover:text-state-error"
                                aria-label="Delete specification"
                                title="Delete specification"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </EditorButton>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </GhostScrollArea>

              {/* Spec PromptBar Dock (custom instructions + template picker) */}
              <div className="mt-2 flex-shrink-0">
                {isReadOnly ? (
                  <div className="rounded-2xl bg-bg-elevated p-3 text-xs text-text-muted">
                    This room is view-only. Ask the owner for edit access to generate specs.
                  </div>
                ) : isSpecQuotaExhausted ? (
                  <div className="rounded-2xl bg-bg-elevated p-3 flex items-center justify-between gap-3 text-xs text-text-muted">
                    <span>
                      {quota?.globalFreeExhausted
                        ? 'Daily free AI capacity reached. Resets at 00:00 UTC.'
                        : 'Daily spec limit reached. Resets at 00:00 UTC.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openWaitlist('ai_spec_quota')}
                      className="shrink-0 cursor-pointer font-medium text-accent-primary-text hover:underline"
                    >
                      Join waitlist
                    </button>
                  </div>
                ) : (
                  <PromptBar
                    placeholder={
                      !hasCanvasNodes
                        ? 'Add canvas nodes to generate a spec...'
                        : isSomeoneElseThinking
                          ? `Waiting for ${collaboratorThinkingName}...`
                          : 'Optional focus instructions, or click send to generate...'
                    }
                    sources={SPEC_SOURCES}
                    commands={[]}
                    models={SPEC_PROMPT_TEMPLATES}
                    defaultModel={DEFAULT_SPEC_TEMPLATE_KEY}
                    modelAriaLabel="Choose spec template"
                    modelIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
                    allowEmptySend={hasCanvasNodes}
                    disabled={!hasCanvasNodes || isGeneratingSpec || isSomeoneElseThinking}
                    efforts={EFFORT_LEVELS}
                    defaultEffort={preferredDefaultEffort}
                    afterEffort={
                      quota ? (
                        <UsageRing
                          quota={quota}
                          focusKind="spec"
                          onRequestWaitlist={openWaitlist}
                        />
                      ) : undefined
                    }
                    busy={false}
                    onSend={(text, detail) =>
                      handleGenerateSpec({
                        instructions: text,
                        template: detail.model?.key,
                        effort: detail.effort,
                        attachments: detail.attachments,
                      })
                    }
                    onAttach={handleAttachFile}
                    background="var(--bg-elevated)"
                    color="var(--text-primary)"
                    menuBackground="var(--bg-subtle)"
                    sparkColor="var(--accent-primary)"
                    sparkBoost={1}
                    width={396}
                    radius={16}
                    maxRows={4}
                  />
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </aside>

      <SpecPreviewDialog
        previewSpec={previewSpec}
        isLoadingPreview={isLoadingPreview}
        isSavingSpec={isSavingSpec}
        copiedSpec={copiedSpec}
        isReadOnly={isReadOnly}
        specMarkdownRef={specMarkdownRef}
        onClose={() => setPreviewSpec(null)}
        onCopyMarkdown={handleCopyMarkdown}
        onPrintSpec={handlePrintSpec}
        onDownloadSpec={handleDownloadSpec}
        onSaveSpec={handleSaveSpecEdit}
      />

      <WaitlistDialog
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        defaultPlan="pro"
        source={waitlistSource}
      />
    </>
  )
}
