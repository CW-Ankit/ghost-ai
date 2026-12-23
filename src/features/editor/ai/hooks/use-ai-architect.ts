'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useAction, useQuery, useMutation } from 'convex/react'
import { useUpdateMyPresence, useOthers } from '@liveblocks/react'
import { useReactFlow, useStore } from '@xyflow/react'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import { Doc, Id } from '@/convex/_generated/dataModel'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { useAppSettings } from '@/hooks/use-app-settings'
import { printSpecDocument } from '@/features/editor/ai/lib/print-spec'
import {
  buildAiHistoryPayload,
  computeArchitectureDiffs,
  enrichPromptWithAttachments,
  prepareGraphForAi,
  resolveAiDefaults,
  resolveSurfaceViewportCenter,
  shouldRefitViewportAfterAi,
} from '@/features/editor/ai/lib/ai-helpers'
import {
  CLOUDFLARE_FALLBACK_MODELS,
  type AiDesignResult,
  type ChatMessage,
  type PreviewSpecState,
  type ToolStepItem,
} from '@/features/editor/ai/lib/ai-catalog'
import type { PromptBarModel, PromptBarSendDetail } from '@/features/editor/ai/components/prompt-bar'

const DIFF_CLEAR_DELAY_MS = 12000
const nextId = (prefix: string) => `${prefix}-${Date.now()}`
const formatTimestamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

async function fetchSpecMarkdown(specId: Id<'specs'>, filePath: string): Promise<string> {
  const response = await fetch(`/api/specs/${specId}?url=${encodeURIComponent(filePath)}`)
  if (!response.ok) {
    throw new Error(
      response.status === 401 || response.status === 403
        ? 'Not authorized to load this specification'
        : `Failed to load specification content (${response.status})`
    )
  }
  return response.text()
}

/**
 * Orchestrates live AI Architect prompts, streaming presence, diff reconciliation,
 * viewport refit, and project Markdown specifications behind a clean sidebar hook.
 */
export function useAiArchitectSession(params: { projectId?: string; isReadOnly?: boolean }) {
  const { projectId, isReadOnly = false } = params
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [activeTab, setActiveTab] = useState('architect')
  const [isGeneratingDesign, setIsGeneratingDesign] = useState(false)
  const [isGeneratingSpec, setIsGeneratingSpec] = useState(false)
  const [liveSteps, setLiveSteps] = useState<string[]>([])
  const [attachedContext, setAttachedContext] = useState<Record<string, string>>({})
  const [previewSpec, setPreviewSpec] = useState<PreviewSpecState | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [copiedSpec, setCopiedSpec] = useState(false)
  const [isSavingSpec, setIsSavingSpec] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const specMarkdownRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileResolveRef = useRef<((files: string[]) => void) | null>(null)
  const generationSeqRef = useRef(0)
  const diffClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { settings } = useAppSettings()
  const activeModelsQuery = useQuery(api.aiModels.listActiveModels)
  const quota = useQuery(api.usageQuotas.getMyQuota, {})

  const allowedTierSet = useMemo(
    () => new Set<string>(quota?.limits.allowedTiers ?? ['fast']),
    [quota?.limits.allowedTiers]
  )

  const planFilteredModels = useMemo(() => {
    if (!activeModelsQuery || activeModelsQuery.length === 0) return undefined
    const filtered = activeModelsQuery.filter((m) => allowedTierSet.has(m.tier))
    return filtered.length > 0 ? filtered : activeModelsQuery.filter((m) => m.tier === 'fast')
  }, [activeModelsQuery, allowedTierSet])

  const availableModels: PromptBarModel[] = useMemo(() => {
    if (!planFilteredModels || planFilteredModels.length === 0) {
      const fastFallback = CLOUDFLARE_FALLBACK_MODELS.filter((m) =>
        allowedTierSet.has((m.tag ?? '').toLowerCase())
      )
      return fastFallback.length > 0 ? fastFallback : [CLOUDFLARE_FALLBACK_MODELS[0]]
    }
    return planFilteredModels.map((m) => ({
      key: m.modelId,
      name: m.name,
      tag: m.tag,
    }))
  }, [planFilteredModels, allowedTierSet])

  const {
    modelKey: preferredDefaultModel,
    modelName: preferredModelName,
    effort: preferredDefaultEffort,
  } = resolveAiDefaults(settings, planFilteredModels)
  const preferredModelDisplay =
    availableModels.find((m) => m.key === preferredDefaultModel)?.name || preferredModelName

  const isTokenBudgetExhausted = Boolean(
    quota && quota.usage.tokensUsed >= quota.limits.maxTokensPerDay
  )
  const isDesignQuotaExhausted = Boolean(
    quota &&
      (quota.globalFreeExhausted ||
        isTokenBudgetExhausted ||
        quota.usage.designRuns >= quota.limits.maxDesignRunsPerDay)
  )
  const isSpecQuotaExhausted = Boolean(
    quota &&
      (quota.globalFreeExhausted ||
        isTokenBudgetExhausted ||
        quota.usage.specRuns >= quota.limits.maxSpecRunsPerDay)
  )

  const { fitView, getNodes, getEdges, screenToFlowPosition } = useReactFlow()
  const selectedCount = useStore(
    useCallback(
      (s) => s.nodes.filter((n) => n.selected).length + s.edges.filter((e) => e.selected).length,
      []
    )
  )
  const updateMyPresence = useUpdateMyPresence()
  const collaboratorThinkingName = useOthers((others) => {
    const thinking = others.find((other) => other.presence?.thinking)
    return thinking ? thinking.info?.displayName || 'A collaborator' : null
  })
  const isSomeoneElseThinking = collaboratorThinkingName !== null

  const generateDesignAction = useAction(api.ai.generateDesign)
  const generateSpecAction = useAction(api.ai.generateSpec)
  const removeSpecMutation = useMutation(api.specs.remove)

  const specsQuery = useQuery(
    api.specs.listByProject,
    projectId ? { projectId: projectId as Id<'projects'> } : 'skip'
  )
  const specs: Doc<'specs'>[] = specsQuery ?? []
  const isSpecsLoading = Boolean(projectId) && specsQuery === undefined

  const {
    project,
    nodeCount,
    getCanvasSnapshot,
    applyAiArchitecture,
    clearAiDiffs,
  } = useEditorRoom()
  const canDeleteSpecs = !isReadOnly && Boolean(project?.canManage ?? true)

  const scheduleDiffClear = useCallback(() => {
    if (diffClearTimerRef.current) clearTimeout(diffClearTimerRef.current)
    diffClearTimerRef.current = setTimeout(() => {
      diffClearTimerRef.current = null
      clearAiDiffs()
    }, DIFF_CLEAR_DELAY_MS)
  }, [clearAiDiffs])

  useEffect(() => {
    return () => {
      if (diffClearTimerRef.current) {
        clearTimeout(diffClearTimerRef.current)
        diffClearTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isGeneratingDesign])

  const handleAttachFile = useCallback(() => {
    return new Promise<string[]>((resolve) => {
      fileResolveRef.current = resolve
      fileInputRef.current?.click()
    })
  }, [])

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) {
      fileResolveRef.current?.([])
      fileResolveRef.current = null
      return
    }

    const names: string[] = []
    const nextContext: Record<string, string> = {}
    for (const file of files.slice(0, 3)) {
      try {
        const text = await file.text()
        names.push(file.name)
        nextContext[file.name] = text.slice(0, 2000)
      } catch {
        // Ignore unreadable files
      }
    }
    setAttachedContext((prev) => ({ ...prev, ...nextContext }))
    fileResolveRef.current?.(names)
    fileResolveRef.current = null
  }

  const handleStopGeneration = useCallback(() => {
    generationSeqRef.current += 1
    setIsGeneratingDesign(false)
    setLiveSteps([])
    updateMyPresence({ thinking: false })
    toast.dismiss('generating-arch')
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-stop-${Date.now()}`,
        sender: 'assistant',
        content: 'Generation stopped before applying changes to the canvas.',
        timestamp: formatTimestamp(),
        steps: [
          {
            id: `cancelled-${Date.now()}`,
            tool: 'abort',
            label: 'Cancelled Ghost AI architect run',
            status: 'cancelled',
          },
        ],
      },
    ])
  }, [updateMyPresence])

  const handleGenerateSpec = async (options?: {
    instructions?: string
    template?: string
    modelKey?: string
    effort?: string
    attachments?: string[]
  }) => {
    if (isReadOnly) return
    if (isSomeoneElseThinking) {
      toast.info(`${collaboratorThinkingName} is generating right now. Wait a moment and try again.`)
      return
    }
    if (!projectId) {
      toast.error('Project not found')
      return
    }

    const liveNodes = getNodes()
    const liveEdges = getEdges()
    const fallbackSnapshot = liveNodes.length > 0 ? null : getCanvasSnapshot()
    const specNodes = liveNodes.length > 0 ? liveNodes : (fallbackSnapshot?.nodes ?? [])
    const specEdges = liveNodes.length > 0 ? liveEdges : (fallbackSnapshot?.edges ?? [])
    const preparedSpec = prepareGraphForAi(specNodes, specEdges)
    if (!preparedSpec.nodes || preparedSpec.nodes.length === 0) {
      toast.error('Add a node before generating a spec.')
      return
    }

    const enrichedInstructions = options?.instructions?.trim()
      ? enrichPromptWithAttachments(
          options.instructions.trim(),
          options.attachments || [],
          attachedContext
        )
      : undefined

    updateMyPresence({ thinking: true })
    setIsGeneratingSpec(true)

    try {
      const result = await generateSpecAction({
        projectId: projectId as Id<'projects'>,
        nodes: preparedSpec.nodes,
        edges: preparedSpec.edges,
        ...(enrichedInstructions ? { instructions: enrichedInstructions } : {}),
        ...(options?.template ? { template: options.template } : {}),
        model: options?.modelKey || preferredDefaultModel,
        effort: options?.effort || preferredDefaultEffort,
      })

      toast.success(`Generated "${result.title}"`)
      setActiveTab('specs')
    } catch (error: unknown) {
      console.error('Spec generation failed:', error)
      toast.error(
        error instanceof Error && error.message ? error.message : 'Failed to generate specification'
      )
    } finally {
      setIsGeneratingSpec(false)
      updateMyPresence({ thinking: false })
    }
  }

  const handleSendMessage = async (textToSend: string, detail?: PromptBarSendDetail) => {
    if (isReadOnly) return
    if (isSomeoneElseThinking) {
      toast.info(`${collaboratorThinkingName} is generating right now. Wait a moment and try again.`)
      return
    }
    const rawContent = textToSend.trim()
    if (!rawContent || isGeneratingDesign) return

    if (!projectId) {
      toast.error('Project not found. Reload and try again.')
      return
    }

    if (rawContent.startsWith('/spec')) {
      const customInstructions = rawContent.replace(/^\/spec\b/i, '').trim()
      await handleGenerateSpec({
        instructions: customInstructions || undefined,
        modelKey: detail?.model?.key,
        effort: detail?.effort,
        attachments: detail?.attachments,
      })
      return
    }

    const attachmentNames = detail?.attachments || []
    const enrichedPrompt = enrichPromptWithAttachments(rawContent, attachmentNames, attachedContext)

    setMessages((prev) => [
      ...prev,
      {
        id: nextId('msg'),
        sender: 'user',
        content: rawContent,
        timestamp: formatTimestamp(),
        attachments: attachmentNames.length > 0 ? attachmentNames : undefined,
      },
    ])

    const liveNodes = getNodes()
    const liveEdges = getEdges()
    const fallbackSnapshot = liveNodes.length > 0 ? null : getCanvasSnapshot()
    const preGenNodes = liveNodes.length > 0 ? liveNodes : (fallbackSnapshot?.nodes ?? [])
    const preGenEdges = liveNodes.length > 0 ? liveEdges : (fallbackSnapshot?.edges ?? [])
    const preparedGraph = prepareGraphForAi(preGenNodes, preGenEdges)
    const hasExisting = preGenNodes.length > 0
    const viewportCenter = resolveSurfaceViewportCenter(screenToFlowPosition)
    const historyPayload = buildAiHistoryPayload(messages)

    const seq = ++generationSeqRef.current
    const startedAt = performance.now()
    setLiveSteps(
      hasExisting
        ? ['Inspecting existing canvas topology', 'Invoking Ghost AI canvas tools']
        : ['Analyzing system requirements', 'Invoking Ghost AI canvas tools']
    )
    updateMyPresence({ thinking: true })
    setIsGeneratingDesign(true)

    try {
      const result: AiDesignResult | undefined = await generateDesignAction({
        projectId: projectId as Id<'projects'>,
        prompt: enrichedPrompt,
        model: detail?.model?.key || preferredDefaultModel,
        effort: detail?.effort || preferredDefaultEffort,
        currentNodes: hasExisting ? preparedGraph.nodes : undefined,
        currentEdges: hasExisting ? preparedGraph.edges : undefined,
        selectedNodeIds:
          preparedGraph.selectedNodeIds.length > 0 ? preparedGraph.selectedNodeIds : undefined,
        selectedEdgeIds:
          preparedGraph.selectedEdgeIds.length > 0 ? preparedGraph.selectedEdgeIds : undefined,
        viewportCenter,
        history: historyPayload.length > 0 ? historyPayload : undefined,
      })

      if (seq !== generationSeqRef.current) return

      const elapsedSeconds = Number(((performance.now() - startedAt) / 1000).toFixed(1))
      const returnedSteps: ToolStepItem[] =
        result && Array.isArray(result.steps) ? result.steps : []

      if (!result || !Array.isArray(result.nodes) || !Array.isArray(result.edges)) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('msg-resp'),
            sender: 'assistant',
            content:
              result?.summary && result.summary.trim().length > 0
                ? result.summary
                : 'The model replied without modifying the canvas.',
            timestamp: formatTimestamp(),
            type: hasExisting ? 'refinement' : 'initial',
            modelName: detail?.model?.name || preferredModelDisplay,
            effort: detail?.effort || preferredDefaultEffort,
            elapsedSeconds,
            steps: returnedSteps,
          },
        ])
        return
      }

      const nodesWithDiff = computeArchitectureDiffs(preGenNodes, result.nodes)
      const addedCount = nodesWithDiff.filter((n) => n.data?.diff === 'added').length
      const modifiedCount = nodesWithDiff.filter((n) => n.data?.diff === 'modified').length

      applyAiArchitecture(
        { nodes: nodesWithDiff, edges: result.edges },
        { nodes: preGenNodes, edges: preGenEdges }
      )
      scheduleDiffClear()

      if (
        shouldRefitViewportAfterAi({
          previousNodeCount: preGenNodes.length,
          nextNodeCount: result.nodes.length,
          steps: returnedSteps,
        })
      ) {
        setTimeout(() => {
          fitView({ duration: 500, padding: 0.2 })
        }, 150)
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId('msg-resp'),
          sender: 'assistant',
          content:
            result.summary && result.summary.trim().length > 0
              ? result.summary
              : hasExisting
                ? 'Architecture updated'
                : 'Architecture generated',
          timestamp: formatTimestamp(),
          type: hasExisting ? 'refinement' : 'initial',
          modelName: detail?.model?.name || preferredModelDisplay,
          effort: detail?.effort || preferredDefaultEffort,
          elapsedSeconds,
          steps: returnedSteps,
          diffStats: { added: addedCount, modified: modifiedCount },
        },
      ])
      toast.success(hasExisting ? 'Architecture updated' : 'Architecture generated')
    } catch (error: unknown) {
      if (seq !== generationSeqRef.current) return
      console.error('AI Generation failed:', error)
      const errorMessage =
        error instanceof Error && error.message ? error.message : 'Failed to generate architecture'
      toast.error(errorMessage)
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('msg-err'),
          sender: 'assistant',
          content: `Could not generate architecture. ${errorMessage}`,
          timestamp: formatTimestamp(),
          isError: true,
          steps: [
            {
              id: nextId('err'),
              tool: 'error',
              label: 'Ghost AI tool execution failed',
              status: 'failed',
            },
          ],
        },
      ])
    } finally {
      if (seq === generationSeqRef.current) {
        setIsGeneratingDesign(false)
        setLiveSteps([])
        updateMyPresence({ thinking: false })
      }
    }
  }

  const handleOpenSpecPreview = async (spec: Doc<'specs'>) => {
    setIsLoadingPreview(true)
    setPreviewSpec({ _id: spec._id, title: spec.title, content: '', filePath: spec.filePath })
    try {
      let content: string
      if (spec.filePath.startsWith('data:')) {
        const commaIndex = spec.filePath.indexOf(',')
        content = decodeURIComponent(spec.filePath.slice(commaIndex + 1))
      } else {
        content = await fetchSpecMarkdown(spec._id, spec.filePath)
      }
      setPreviewSpec({ _id: spec._id, title: spec.title, content, filePath: spec.filePath })
    } catch (error: unknown) {
      console.error('Spec preview failed:', error)
      toast.error(
        error instanceof Error && error.message
          ? `Could not load preview: ${error.message}`
          : 'Could not load preview'
      )
      setPreviewSpec(null)
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleDownloadSpec = async (spec: { _id: Id<'specs'>; title: string; filePath: string }) => {
    const filename = `${spec.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.md`
    try {
      if (spec.filePath.startsWith('data:')) {
        const link = document.createElement('a')
        link.href = spec.filePath
        link.download = filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        toast.success('Download started')
        return
      }

      const content = await fetchSpecMarkdown(spec._id, spec.filePath)
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(objectUrl)
      toast.success('Download started')
    } catch (error: unknown) {
      console.error('Spec download failed:', error)
      toast.error(
        error instanceof Error && error.message ? error.message : 'Could not start download'
      )
    }
  }

  const handleDeleteSpec = async (specId: Id<'specs'>) => {
    if (!canDeleteSpecs) return
    try {
      await removeSpecMutation({ specId })
      toast.success('Specification removed')
      if (previewSpec) setPreviewSpec(null)
    } catch (error: unknown) {
      toast.error(
        `Could not delete spec. ${
          error instanceof Error && error.message ? error.message : 'Please try again.'
        }`
      )
    }
  }

  const handleCopyMarkdown = async () => {
    if (!previewSpec?.content) return
    try {
      await navigator.clipboard.writeText(previewSpec.content)
      setCopiedSpec(true)
      toast.success('Markdown copied to clipboard')
      setTimeout(() => setCopiedSpec(false), 2000)
    } catch {
      toast.error('Could not copy to clipboard. Select the text and copy it manually.')
    }
  }

  const handleSaveSpecEdit = async (
    specId: Id<'specs'>,
    title: string,
    content: string
  ): Promise<boolean> => {
    if (isReadOnly) return false
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      toast.error('Specification title cannot be empty')
      return false
    }

    setIsSavingSpec(true)
    try {
      const response = await fetch(`/api/specs/${specId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: cleanTitle, content }),
      })

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(data?.error || 'Failed to save specification')
      }

      const data = (await response.json()) as { title: string; filePath: string }
      setPreviewSpec((prev) =>
        prev && prev._id === specId
          ? { ...prev, title: data.title, content, filePath: data.filePath }
          : prev
      )
      toast.success('Specification saved')
      return true
    } catch (error: unknown) {
      console.error('Failed to save specification:', error)
      toast.error(error instanceof Error && error.message ? error.message : 'Failed to save spec')
      return false
    } finally {
      setIsSavingSpec(false)
    }
  }

  const handlePrintSpec = () => {
    if (!previewSpec || !specMarkdownRef.current) return
    printSpecDocument({
      title: previewSpec.title,
      htmlContent: specMarkdownRef.current.innerHTML,
    })
  }

  return {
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
    collaboratorThinkingName: collaboratorThinkingName ?? 'A collaborator',
    specs,
    isSpecsLoading,
    nodeCount,
    hasCanvasNodes: nodeCount > 0,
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
  }
}
