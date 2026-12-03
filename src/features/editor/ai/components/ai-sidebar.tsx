'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  X,
  FileText,
  Download,
  Layers,
  Terminal,
  Cpu,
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
import {
  Attachment01Icon,
  Cursor01Icon,
  Layers01Icon,
} from '@hugeicons/core-free-icons'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import PromptBar, {
  type PromptBarCommand,
  type PromptBarModel,
  type PromptBarSendDetail,
  type PromptBarSource,
} from './prompt-bar'
import StatusMark, { type StatusMarkStatus } from './status-mark'
import ThoughtLine from './thought-line'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useAction, useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Doc, Id } from '@/convex/_generated/dataModel'
import {
  shallow,
  useMutation as useLiveblocksMutation,
  useStorage,
  useUpdateMyPresence,
  useOthers,
} from '@liveblocks/react'
import { LiveObject, LiveMap } from '@liveblocks/client'
import type { JsonObject, Json, LsonObject } from '@liveblocks/client'
import { useReactFlow } from '@xyflow/react'
import { toast } from 'sonner'
import ReactMarkdown from 'react-markdown'
import { printSpecDocument } from '@/features/editor/ai/lib/print-spec'
import { computeArchitectureDiffs } from '@/features/editor/ai/lib/ai-helpers'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'
import { GhostArchitectIdle, GhostThinking } from '@/components/illustrations'

interface AISidebarProps {
  isOpen: boolean
  onClose: () => void
  projectId?: string
  isReadOnly?: boolean
}

interface ToolStepItem {
  id: string
  tool: string
  label: string
  status: StatusMarkStatus
}

interface ChatMessage {
  id: string
  sender: 'user' | 'assistant'
  content: string
  timestamp: string
  isError?: boolean
  type?: 'initial' | 'refinement'
  modelName?: string
  effort?: string
  elapsedSeconds?: number
  steps?: ToolStepItem[]
  diffStats?: { added: number; modified: number }
  attachments?: string[]
}

interface PreviewSpecState {
  _id: Id<'specs'>
  title: string
  content: string
  filePath: string
}

// Canvas elements as returned by the AI design action and as stored in the
// Liveblocks room (plain representation). Data payloads stay `unknown` here —
// values are narrowed to Json at the storage write boundary. Structural types
// keep this component independent of where the Liveblocks/Convex types live.
interface AiGeneratedNode {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  data?: Record<string, unknown>
  style?: JsonObject
}

interface AiGeneratedEdge {
  id: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  markerEnd?: JsonObject | string
  data?: Record<string, unknown>
}

// Pre-generation snapshot of the elements stored in the Liveblocks room.
interface AiSnapshotNode {
  id?: string
  type?: string
  position?: { x?: number; y?: number }
  data?: Record<string, unknown>
  style?: JsonObject
}

interface AiSnapshotEdge {
  id?: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  markerEnd?: JsonObject | string
  data?: Record<string, unknown>
}

interface AiCanvasSnapshot {
  nodes: AiSnapshotNode[]
  edges: AiSnapshotEdge[]
}

// Result of the generateDesign action. Absent nodes/edges means the model
// answered conversationally and nothing should be applied to the canvas.
interface AiDesignResult {
  nodes?: AiGeneratedNode[]
  edges?: AiGeneratedEdge[]
  summary?: string
  steps?: ToolStepItem[]
}

type LiveElementObject = LiveObject<LsonObject>
type LiveElementMap = LiveMap<string, LiveElementObject>
type LiveFlowObject = LiveObject<{ nodes: LiveElementMap; edges: LiveElementMap }>

const EMPTY_CANVAS_SNAPSHOT: AiCanvasSnapshot = { nodes: [], edges: [] }
const NODE_DATA_FIELDS = ['label', 'shape', 'color', 'fontSize', 'borderStyle', 'locked', 'diff'] as const
const EDGE_DATA_FIELDS = ['label', 'lineStyle', 'lineType', 'arrowType'] as const
const DIFF_CLEAR_DELAY_MS = 12000

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toSnapshotList<T>(source: unknown): T[] {
  if (source instanceof Map) {
    return Array.from(source.values(), (value) => value as T)
  }
  if (isPlainRecord(source)) {
    return Object.values(source).map((value) => value as T)
  }
  return []
}

function readCanvasSnapshot(root: unknown): AiCanvasSnapshot {
  if (!isPlainRecord(root) || !isPlainRecord(root.flow)) return EMPTY_CANVAS_SNAPSHOT
  return {
    nodes: toSnapshotList<AiSnapshotNode>(root.flow.nodes),
    edges: toSnapshotList<AiSnapshotEdge>(root.flow.edges),
  }
}

function toLiveFlow(value: unknown): LiveFlowObject | undefined {
  if (!(value instanceof LiveObject)) return undefined
  if (!(value.get('nodes') instanceof LiveMap)) return undefined
  if (!(value.get('edges') instanceof LiveMap)) return undefined
  return value as LiveFlowObject
}

function jsonEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

function isJsonValue(value: unknown): value is Json {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return true
  }
  if (Array.isArray(value)) return value.every(isJsonValue)
  if (isPlainRecord(value)) return Object.values(value).every(isJsonValue)
  return false
}

/** Keeps only JSON-serializable entries so the value can live in storage. */
function toLiveProps(data: Record<string, unknown> | undefined): JsonObject {
  const props: JsonObject = {}
  for (const [key, value] of Object.entries(data || {})) {
    if (isJsonValue(value)) props[key] = value
  }
  return props
}

function createLiveNode(node: AiGeneratedNode): LiveElementObject {
  return new LiveObject<LsonObject>({
    id: node.id,
    type: node.type || 'canvasNode',
    position: { x: node.position?.x ?? 0, y: node.position?.y ?? 0 },
    data: new LiveObject<LsonObject>(toLiveProps(node.data)),
    ...(node.style ? { style: node.style } : {}),
  })
}

function createLiveEdge(edge: AiGeneratedEdge): LiveElementObject {
  return new LiveObject<LsonObject>({
    id: edge.id,
    source: edge.source ?? '',
    target: edge.target ?? '',
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    type: edge.type || 'canvasEdge',
    ...(edge.markerEnd ? { markerEnd: edge.markerEnd } : {}),
    data: new LiveObject<LsonObject>(toLiveProps(edge.data)),
  })
}

function isFreehandElement(nodeObj: LiveElementObject): boolean {
  if (nodeObj.get('type') === 'freehandNode') return true
  const dataObj = nodeObj.get('data')
  if (!(dataObj instanceof LiveObject)) return false
  return dataObj.get('shape') === 'freehand' || Boolean(dataObj.get('pathData'))
}

/**
 * Writes only the fields whose values differ between the AI result and the
 * pre-generation snapshot, so concurrent collaborator edits of fields the
 * model did not change are not reverted. Non-JSON values are never written.
 */
function reconcileElementData(
  dataObj: LiveObject<LsonObject>,
  generatedData: Record<string, unknown> | undefined,
  snapshotData: Record<string, unknown> | undefined,
  fields: readonly string[]
): void {
  if (!generatedData) return
  for (const field of fields) {
    const value = generatedData[field]
    if (value === undefined || !isJsonValue(value)) continue
    const snapshotValue = snapshotData ? snapshotData[field] : undefined
    if (jsonEquals(value, snapshotValue)) continue
    dataObj.set(field, value)
  }
}

function reconcileLiveNode(
  existing: LiveElementObject,
  node: AiGeneratedNode,
  snapshotNode: AiSnapshotNode | undefined
): void {
  const nextType = node.type || 'canvasNode'
  if (snapshotNode?.type !== nextType) {
    existing.set('type', nextType)
  }

  if (node.position) {
    const nextPosition = { x: node.position.x ?? 0, y: node.position.y ?? 0 }
    const snapshotPosition = snapshotNode?.position
    if (
      !snapshotPosition ||
      snapshotPosition.x !== nextPosition.x ||
      snapshotPosition.y !== nextPosition.y
    ) {
      existing.set('position', nextPosition)
    }
  }

  const dataObj = existing.get('data')
  if (dataObj instanceof LiveObject) {
    reconcileElementData(dataObj, node.data, snapshotNode?.data, NODE_DATA_FIELDS)
  } else {
    existing.set('data', new LiveObject<LsonObject>(toLiveProps(node.data)))
  }
}

function reconcileLiveEdge(
  existing: LiveElementObject,
  edge: AiGeneratedEdge,
  snapshotEdge: AiSnapshotEdge | undefined
): void {
  const nextSource = edge.source ?? ''
  const nextTarget = edge.target ?? ''
  const nextSourceHandle = edge.sourceHandle ?? null
  const nextTargetHandle = edge.targetHandle ?? null
  if ((snapshotEdge?.source ?? '') !== nextSource) existing.set('source', nextSource)
  if ((snapshotEdge?.target ?? '') !== nextTarget) existing.set('target', nextTarget)
  if ((snapshotEdge?.sourceHandle ?? null) !== nextSourceHandle) {
    existing.set('sourceHandle', nextSourceHandle)
  }
  if ((snapshotEdge?.targetHandle ?? null) !== nextTargetHandle) {
    existing.set('targetHandle', nextTargetHandle)
  }

  if (edge.markerEnd && !jsonEquals(edge.markerEnd, snapshotEdge?.markerEnd)) {
    existing.set('markerEnd', edge.markerEnd)
  }

  const dataObj = existing.get('data')
  if (dataObj instanceof LiveObject) {
    reconcileElementData(dataObj, edge.data, snapshotEdge?.data, EDGE_DATA_FIELDS)
  } else {
    existing.set('data', new LiveObject<LsonObject>(toLiveProps(edge.data)))
  }
}

// Blob-hosted specs are private; their content must be read through the
// authenticated server route, which verifies the record before streaming it.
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

const MISTRAL_MODELS: PromptBarModel[] = [
  { key: 'ministral-14b-latest', name: 'Ministral 14B', tag: 'Smart' },
  { key: 'ministral-8b-latest', name: 'Ministral 8B', tag: 'Fast' },
]

const EFFORT_LEVELS = ['Low', 'Medium', 'High', 'Extra', 'Max']

const ARCHITECT_SOURCES: PromptBarSource[] = [
  {
    key: 'files',
    name: 'Context file',
    description: 'Attach .md, .txt, or .json brief',
    icon: Attachment01Icon,
    attach: true,
  },
  {
    key: 'canvas',
    name: 'Canvas',
    description: 'Reference current diagram topology',
    icon: Layers01Icon,
  },
  {
    key: 'selection',
    name: 'Selection',
    description: 'Focus on selected nodes',
    icon: Cursor01Icon,
  },
]

const ARCHITECT_COMMANDS: PromptBarCommand[] = [
  { key: 'architect', name: '/architect', description: 'Generate a new system diagram' },
  { key: 'refine', name: '/refine', description: 'Modify or extend the current canvas' },
  { key: 'layout', name: '/layout', description: 'Auto-arrange nodes cleanly' },
  { key: 'annotate', name: '/annotate', description: 'Add tier headers & notes' },
  { key: 'spec', name: '/spec', description: 'Generate a technical spec from canvas' },
]

const STARTER_PROMPTS = [
  {
    icon: Layers,
    label: 'Design an e-commerce backend',
    prompt:
      'Design an e-commerce backend architecture with API Gateway, Auth Service, Product Catalog, Payment Processing, and Kafka event streaming.',
  },
  {
    icon: Terminal,
    label: 'Create a real-time chat system',
    prompt:
      'Create a real-time chat app architecture using WebSockets, Redis pub/sub, message queue, and partitioned PostgreSQL storage.',
  },
  {
    icon: Cpu,
    label: 'Build an AI RAG pipeline',
    prompt:
      'Build a production RAG pipeline with Ingestion Workers, Embedding Service, Vector DB, LLM Router, and Observability.',
  },
]

const REFINEMENT_PROMPTS = [
  {
    icon: Layers,
    label: 'Add a Redis caching layer',
    prompt:
      'Add a Redis caching layer in front of the primary database to speed up reads and manage sessions.',
  },
  {
    icon: Terminal,
    label: 'Add auth & rate limiting',
    prompt:
      'Add a dedicated Auth Service with JWT validation and rate limiting connected to the API Gateway.',
  },
  {
    icon: Cpu,
    label: 'Auto-layout & add tier labels',
    prompt:
      '/layout Arrange the current diagram cleanly and add tier header annotations.',
  },
]

const nextId = (prefix: string) => `${prefix}-${Date.now()}`
const nowPerf = () => performance.now()

export function AISidebar({ isOpen, onClose, projectId, isReadOnly = false }: AISidebarProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [activeTab, setActiveTab] = useState('architect')
  const [isGeneratingDesign, setIsGeneratingDesign] = useState(false)
  const [isGeneratingSpec, setIsGeneratingSpec] = useState(false)
  const [liveSteps, setLiveSteps] = useState<string[]>([])
  const [attachedContext, setAttachedContext] = useState<Record<string, string>>({})
  const [previewSpec, setPreviewSpec] = useState<PreviewSpecState | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [copiedSpec, setCopiedSpec] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const specMarkdownRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileResolveRef = useRef<((files: string[]) => void) | null>(null)
  const generationSeqRef = useRef(0)
  const diffClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { fitView } = useReactFlow()
  const updateMyPresence = useUpdateMyPresence()
  const others = useOthers()

  const thinkingCollaborator = others.find((other) => other.presence?.thinking)
  const isSomeoneElseThinking = Boolean(thinkingCollaborator)
  const collaboratorThinkingName = thinkingCollaborator?.info?.displayName || 'A collaborator'

  const generateDesignAction = useAction(api.ai.generateDesign)
  const generateSpecAction = useAction(api.ai.generateSpec)
  const removeSpecMutation = useMutation(api.specs.remove)

  // undefined (with a project id) means the query is still loading.
  const specsQuery = useQuery(
    api.specs.listByProject,
    projectId ? { projectId: projectId as Id<'projects'> } : 'skip'
  )
  const specs: Doc<'specs'>[] = specsQuery ?? []
  const isSpecsLoading = Boolean(projectId) && specsQuery === undefined

  const canvasElements = useStorage(readCanvasSnapshot, shallow) ?? EMPTY_CANVAS_SNAPSHOT

  const applyGeneratedArchitecture = useLiveblocksMutation(
    (
      { storage },
      payload: {
        generated: { nodes: AiGeneratedNode[]; edges: AiGeneratedEdge[] }
        snapshotNodes: AiSnapshotNode[]
        snapshotEdges: AiSnapshotEdge[]
      }
    ) => {
      const generatedNodes = (payload.generated.nodes || []).filter(
        (node): node is AiGeneratedNode => typeof node.id === 'string' && node.id.length > 0
      )
      const generatedEdges = (payload.generated.edges || []).filter(
        (edge): edge is AiGeneratedEdge => typeof edge.id === 'string' && edge.id.length > 0
      )
      const generatedNodeIds = new Set(generatedNodes.map((node) => node.id))
      const generatedEdgeIds = new Set(generatedEdges.map((edge) => edge.id))
      const snapshotNodeIds = new Set(
        payload.snapshotNodes
          .map((node) => node.id)
          .filter((id): id is string => typeof id === 'string')
      )
      const snapshotEdgeIds = new Set(
        payload.snapshotEdges
          .map((edge) => edge.id)
          .filter((id): id is string => typeof id === 'string')
      )
      const snapshotNodesById = new Map(
        payload.snapshotNodes
          .filter((node): node is AiSnapshotNode & { id: string } => typeof node.id === 'string')
          .map((node) => [node.id, node])
      )
      const snapshotEdgesById = new Map(
        payload.snapshotEdges
          .filter((edge): edge is AiSnapshotEdge & { id: string } => typeof edge.id === 'string')
          .map((edge) => [edge.id, edge])
      )

      const flow = toLiveFlow(storage.get('flow'))

      if (!flow) {
        // A malformed pre-existing flow is left untouched rather than clobbered.
        if (storage.get('flow') !== undefined) return

        const nodesMap = new LiveMap<string, LiveElementObject>()
        const edgesMap = new LiveMap<string, LiveElementObject>()
        for (const node of generatedNodes) {
          nodesMap.set(node.id, createLiveNode(node))
        }
        for (const edge of generatedEdges) {
          edgesMap.set(edge.id, createLiveEdge(edge))
        }
        storage.set('flow', new LiveObject({ nodes: nodesMap, edges: edgesMap }))
        return
      }

      const nodesMap = flow.get('nodes')
      const edgesMap = flow.get('edges')

      // Removal pass: only drop elements that existed before generation started
      // and that the AI result no longer contains. Elements created after the
      // snapshot (collaborator additions) and freehand sketches, which are not
      // representable in the AI graph, are always preserved.
      for (const key of Array.from(nodesMap.keys())) {
        if (generatedNodeIds.has(key)) continue
        if (!snapshotNodeIds.has(key)) continue
        const nodeObj = nodesMap.get(key)
        if (!nodeObj || isFreehandElement(nodeObj)) continue
        nodesMap.delete(key)
      }

      for (const key of Array.from(edgesMap.keys())) {
        if (generatedEdgeIds.has(key)) continue
        if (!snapshotEdgeIds.has(key)) continue
        edgesMap.delete(key)
      }

      // Reconcile pass: write only fields whose values differ between the AI
      // result and the pre-generation snapshot, so concurrent edits of fields
      // the model did not change are not reverted.
      for (const node of generatedNodes) {
        const existing = nodesMap.get(node.id)
        if (existing) {
          reconcileLiveNode(existing, node, snapshotNodesById.get(node.id))
        } else {
          nodesMap.set(node.id, createLiveNode(node))
        }
      }

      for (const edge of generatedEdges) {
        const existing = edgesMap.get(edge.id)
        if (existing) {
          reconcileLiveEdge(existing, edge, snapshotEdgesById.get(edge.id))
        } else {
          edgesMap.set(edge.id, createLiveEdge(edge))
        }
      }
    },
    []
  )

  const clearDiffFlags = useLiveblocksMutation(({ storage }) => {
    const flow = toLiveFlow(storage.get('flow'))
    if (!flow) return
    const nodesMap = flow.get('nodes')
    for (const nodeObj of nodesMap.values()) {
      const dataObj = nodeObj.get('data')
      if (dataObj instanceof LiveObject && dataObj.get('diff')) {
        dataObj.set('diff', null)
      }
    }
  }, [])

  // Cancels and replaces any pending clear on every generation so a quick
  // re-run's fresh diff tags are not wiped early.
  const scheduleDiffClear = useCallback(() => {
    if (diffClearTimerRef.current) {
      clearTimeout(diffClearTimerRef.current)
    }
    diffClearTimerRef.current = setTimeout(() => {
      diffClearTimerRef.current = null
      clearDiffFlags()
    }, DIFF_CLEAR_DELAY_MS)
  }, [clearDiffFlags])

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
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        steps: [
          {
            id: `cancelled-${Date.now()}`,
            tool: 'abort',
            label: 'Cancelled Mistral architect run',
            status: 'cancelled',
          },
        ],
      },
    ])
  }, [updateMyPresence])

  const handleGenerateSpec = async (modelKey?: string, effort?: string) => {
    if (isReadOnly) return
    if (!projectId) {
      toast.error('Project not found')
      return
    }

    const { nodes, edges } = canvasElements
    if (!nodes || nodes.length === 0) {
      toast.error('Add a node before generating a spec.')
      return
    }

    updateMyPresence({ thinking: true })
    setIsGeneratingSpec(true)
    toast.loading('Generating spec...', { id: 'spec-gen' })

    try {
      const result = await generateSpecAction({
        projectId: projectId as Id<'projects'>,
        nodes,
        edges,
        siteUrl: window.location.origin,
        model: modelKey,
        effort,
      })

      toast.dismiss('spec-gen')
      toast.success(`Generated "${result.title}"`)
      setActiveTab('specs')
    } catch (error: unknown) {
      toast.dismiss('spec-gen')
      console.error('Spec generation failed:', error)
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : 'Failed to generate specification'
      )
    } finally {
      setIsGeneratingSpec(false)
      updateMyPresence({ thinking: false })
    }
  }

  const handleSendMessage = async (
    textToSend: string,
    detail?: PromptBarSendDetail
  ) => {
    if (isReadOnly) return
    const rawContent = textToSend.trim()
    if (!rawContent || isGeneratingDesign) return

    if (!projectId) {
      toast.error('Project not found. Reload and try again.')
      return
    }

    // Handle /spec slash command directly
    if (rawContent.startsWith('/spec')) {
      await handleGenerateSpec(detail?.model?.key, detail?.effort)
      return
    }

    const attachmentNames = detail?.attachments || []
    let enrichedPrompt = rawContent
    if (attachmentNames.length > 0) {
      const snippets = attachmentNames
        .map((name) => (attachedContext[name] ? `[${name}]\n${attachedContext[name]}` : ''))
        .filter(Boolean)
      if (snippets.length > 0) {
        enrichedPrompt = `${rawContent}\n\nATTACHED CONTEXT:\n${snippets.join('\n\n')}`
      }
    }

    const userMessage: ChatMessage = {
      id: nextId('msg'),
      sender: 'user',
      content: rawContent,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: attachmentNames.length > 0 ? attachmentNames : undefined,
    }

    setMessages((prev) => [...prev, userMessage])

    // Snapshot the canvas at prompt time. The LLM round-trip can take seconds to
    // minutes, so this is the baseline used to reconcile the (stale) result with
    // whatever collaborators changed in the meantime.
    const preGenNodes = canvasElements.nodes
    const preGenEdges = canvasElements.edges
    const hasExisting = preGenNodes.length > 0
    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-4)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }))

    const seq = ++generationSeqRef.current
    const startedAt = nowPerf()
    setLiveSteps(
      hasExisting
        ? ['Inspecting existing canvas topology', 'Invoking Mistral canvas tools']
        : ['Analyzing system requirements', 'Invoking Mistral canvas tools']
    )
    updateMyPresence({ thinking: true })
    setIsGeneratingDesign(true)

    try {
      const result: AiDesignResult | undefined = await generateDesignAction({
        projectId: projectId as Id<'projects'>,
        prompt: enrichedPrompt,
        model: detail?.model?.key || 'ministral-14b-latest',
        effort: detail?.effort || 'Medium',
        currentNodes: hasExisting ? preGenNodes : undefined,
        currentEdges: hasExisting ? preGenEdges : undefined,
        history: historyPayload.length > 0 ? historyPayload : undefined,
      })

      if (seq !== generationSeqRef.current) return

      const elapsedSeconds = Number(((nowPerf() - startedAt) / 1000).toFixed(1))
      const returnedSteps: ToolStepItem[] =
        result && Array.isArray(result.steps) ? result.steps : []

      // Chat-only reply (contract: absent nodes/edges means nothing to apply):
      // render just the assistant message, no canvas apply, fitView, or toast.
      if (!result || !Array.isArray(result.nodes) || !Array.isArray(result.edges)) {
        const chatSummary =
          result?.summary && result.summary.trim().length > 0
            ? result.summary
            : 'The model replied without modifying the canvas.'

        const assistantMessage: ChatMessage = {
          id: nextId('msg-resp'),
          sender: 'assistant',
          content: chatSummary,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: hasExisting ? 'refinement' : 'initial',
          modelName: detail?.model?.name || 'Ministral 14B',
          effort: detail?.effort || 'Medium',
          elapsedSeconds,
          steps: returnedSteps,
        }
        setMessages((prev) => [...prev, assistantMessage])
        return
      }

      const generatedNodes = result.nodes
      const generatedEdges = result.edges
      const nodesWithDiff = computeArchitectureDiffs(preGenNodes, generatedNodes)
      const addedCount = nodesWithDiff.filter((n) => n.data?.diff === 'added').length
      const modifiedCount = nodesWithDiff.filter((n) => n.data?.diff === 'modified').length

      applyGeneratedArchitecture({
        generated: { nodes: nodesWithDiff, edges: generatedEdges },
        snapshotNodes: preGenNodes,
        snapshotEdges: preGenEdges,
      })

      scheduleDiffClear()

      setTimeout(() => {
        fitView({ duration: 500, padding: 0.2 })
      }, 150)

      const summaryText =
        result.summary && result.summary.trim().length > 0
          ? result.summary
          : hasExisting
            ? 'Architecture updated'
            : 'Architecture generated'

      const assistantMessage: ChatMessage = {
        id: nextId('msg-resp'),
        sender: 'assistant',
        content: summaryText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: hasExisting ? 'refinement' : 'initial',
        modelName: detail?.model?.name || 'Mistral Small',
        effort: detail?.effort || 'Medium',
        elapsedSeconds,
        steps: returnedSteps,
        diffStats: { added: addedCount, modified: modifiedCount },
      }
      setMessages((prev) => [...prev, assistantMessage])
      toast.success(hasExisting ? 'Architecture updated' : 'Architecture generated')
    } catch (error: unknown) {
      if (seq !== generationSeqRef.current) return
      console.error('AI Generation failed:', error)
      const errorMessage =
        error instanceof Error && error.message
          ? error.message
          : 'Failed to generate architecture'
      toast.error(errorMessage)

      const assistantError: ChatMessage = {
        id: nextId('msg-err'),
        sender: 'assistant',
        content: `Could not generate architecture. ${errorMessage}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        steps: [
          {
            id: nextId('err'),
            tool: 'error',
            label: 'Mistral tool execution failed',
            status: 'failed',
          },
        ],
      }
      setMessages((prev) => [...prev, assistantError])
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
        // Blob-hosted specs are private: fetch through the authenticated
        // server route instead of the blob URL directly.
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

  const handleDownloadSpec = async (spec: {
    _id: Id<'specs'>
    title: string
    filePath: string
  }) => {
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

      // Fetch the private blob content through the authenticated route first,
      // then hand the browser a local blob URL. Success is only reported once
      // the content actually arrived.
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
        error instanceof Error && error.message
          ? error.message
          : 'Could not start download'
      )
    }
  }

  const handleDeleteSpec = async (specId: Id<'specs'>) => {
    if (isReadOnly) return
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

  const handlePrintSpec = () => {
    if (!previewSpec || !specMarkdownRef.current) return
    printSpecDocument({
      title: previewSpec.title,
      htmlContent: specMarkdownRef.current.innerHTML,
    })
  }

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

                {/* Chat messages / Empty state */}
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
                          Mistral uses canvas tools to build, wire, style, and layout your architecture.
                        </p>
                      </div>

                      <div className="space-y-2 mt-4">
                        <div className="text-[11px] font-medium text-text-faint uppercase tracking-wider px-1">
                          {canvasElements.nodes.length > 0
                            ? 'Refine this diagram'
                            : 'Try a prompt'}
                        </div>
                        <div className="flex flex-col gap-2">
                          {(canvasElements.nodes.length > 0
                            ? REFINEMENT_PROMPTS
                            : STARTER_PROMPTS
                          ).map((item, idx) => {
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
                            msg.sender === 'user' ? 'ml-auto items-end max-w-[86%]' : 'mr-auto items-start w-full'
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
                                  {msg.diffStats && (msg.diffStats.added > 0 || msg.diffStats.modified > 0) && (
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
                            label="Architecting with Mistral…"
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
                          : canvasElements.nodes.length > 0
                            ? 'Refine architecture or type / for tools...'
                            : 'Describe the system you want to build...'
                      }
                      sources={ARCHITECT_SOURCES}
                      commands={ARCHITECT_COMMANDS}
                      models={MISTRAL_MODELS}
                      defaultModel="ministral-14b-latest"
                      efforts={EFFORT_LEVELS}
                      defaultEffort="Medium"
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
                    {/* Generate Spec Action */}
                    <div className="p-3.5 rounded-2xl bg-bg-subtle border border-border-subtle flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-semibold text-text-primary font-heading flex items-center gap-1.5">
                            <FileCode2 className="h-4 w-4 text-accent-primary" />
                            Specification Generator
                          </h4>
                          <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                            Synthesize a production Markdown spec from {canvasElements.nodes.length} canvas nodes.
                          </p>
                        </div>
                        {isGeneratingSpec && (
                          <StatusMark
                            status="running"
                            size={18}
                            color="var(--accent-primary)"
                          />
                        )}
                      </div>

                      <EditorButton
                        tone="ai"
                        size="sm"
                        onClick={() => handleGenerateSpec()}
                        disabled={
                          isGeneratingSpec ||
                          isSomeoneElseThinking ||
                          canvasElements.nodes.length === 0 ||
                          isReadOnly
                        }
                        className="w-full"
                        title={
                          isReadOnly
                            ? 'You need edit access to generate a spec.'
                            : `Generate a spec from ${canvasElements.nodes.length} nodes.`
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

                      {canvasElements.nodes.length === 0 && (
                        <div className="flex items-center gap-1.5 text-[10px] text-state-warning">
                          <AlertTriangle className="h-3 w-3 flex-shrink-0" />
                          <span>Add a node before generating a spec.</span>
                        </div>
                      )}
                    </div>

                    {/* Generated Specs List */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-text-faint uppercase tracking-wider px-1 flex items-center justify-between">
                        <span>Specs</span>
                        {!isSpecsLoading && (
                          <span className="text-[10px] lowercase font-normal">
                            {specs.length}
                          </span>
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
                          <p className="text-xs font-semibold text-text-primary">
                            No specs yet.
                          </p>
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

                                {!isReadOnly && (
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

                              {/* Actions */}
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
