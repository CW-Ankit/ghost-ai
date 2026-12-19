import { DEFAULT_TOOL_STYLE, normalizeOpacity } from '@/convex/lib/canvasGraph'

interface DiffNodeInput {
  id?: string
  position?: { x?: number; y?: number }
  style?: Record<string, unknown> | object
  data?: Record<string, unknown>
}

const DIFF_TRACKED_DATA_FIELDS = [
  'label',
  'shape',
  'color',
  'fontSize',
  'textAlign',
  'borderStyle',
  'fillStyle',
  'roughness',
  'roundness',
  'strokeWidth',
  'strokeColor',
  'opacity',
  'locked',
] as const

function normalizedFieldValue(
  data: Record<string, unknown> | undefined,
  field: (typeof DIFF_TRACKED_DATA_FIELDS)[number],
  shape: string
): unknown {
  const raw = data?.[field]
  if (raw !== undefined && raw !== null) {
    return field === 'opacity' ? normalizeOpacity(raw) : raw
  }
  switch (field) {
    case 'fontSize':
      return DEFAULT_TOOL_STYLE.fontSize
    case 'textAlign':
      return DEFAULT_TOOL_STYLE.textAlign
    case 'borderStyle':
      return shape === 'frame' ? 'dashed' : DEFAULT_TOOL_STYLE.borderStyle
    case 'fillStyle':
      return DEFAULT_TOOL_STYLE.fillStyle
    case 'roughness':
      return DEFAULT_TOOL_STYLE.roughness
    case 'roundness':
      return DEFAULT_TOOL_STYLE.roundness
    case 'strokeWidth':
      return shape === 'frame' ? 1.5 : DEFAULT_TOOL_STYLE.strokeWidth
    case 'opacity':
      return DEFAULT_TOOL_STYLE.opacity
    case 'locked':
      return false
    default:
      return undefined
  }
}

function hasNodeChanged(prev: DiffNodeInput | undefined, next: DiffNodeInput): boolean {
  if (!prev) return false
  const prevShape = typeof prev.data?.shape === 'string' ? prev.data.shape : 'rectangle'
  const nextShape = typeof next.data?.shape === 'string' ? next.data.shape : 'rectangle'
  for (const field of DIFF_TRACKED_DATA_FIELDS) {
    const prevVal = normalizedFieldValue(prev.data, field, prevShape)
    const nextVal = normalizedFieldValue(next.data, field, nextShape)
    if (prevVal !== nextVal) {
      return true
    }
  }
  if (prev.position && next.position) {
    if (
      Math.round(prev.position.x ?? 0) !== Math.round(next.position.x ?? 0) ||
      Math.round(prev.position.y ?? 0) !== Math.round(next.position.y ?? 0)
    ) {
      return true
    }
  }
  if (prev.style && next.style) {
    const prevStyle = prev.style as Record<string, unknown>
    const nextStyle = next.style as Record<string, unknown>
    if (prevStyle.width !== nextStyle.width || prevStyle.height !== nextStyle.height) {
      return true
    }
  }
  return false
}

/**
 * Computes visual architecture diff flags ('added' | 'modified') for incoming nodes
 * compared against the existing canvas elements.
 */
export function computeArchitectureDiffs<
  T extends {
    id: string
    position?: { x?: number; y?: number }
    style?: Record<string, unknown> | object
    data?: Record<string, unknown>
  },
>(
  existingNodes: Array<DiffNodeInput>,
  incomingNodes: T[]
): Array<T & { data: Record<string, unknown> & { diff?: 'added' | 'modified' | null } }> {
  const existingById = new Map<string, DiffNodeInput>()
  for (const node of existingNodes || []) {
    if (node?.id) existingById.set(node.id, node)
  }

  return (incomingNodes || []).map((node) => {
    const existing = existingById.get(node.id)
    let diff: 'added' | 'modified' | null = null
    if (!existing) {
      diff = 'added'
    } else if (hasNodeChanged(existing, node)) {
      diff = 'modified'
    }
    return {
      ...node,
      data: {
        ...(node.data ?? {}),
        diff,
      },
    }
  })
}

export interface PreparedAiGraph {
  nodes: Array<{
    id: string
    type?: string
    position?: { x?: number; y?: number }
    style?: Record<string, unknown>
    width?: number
    height?: number
    zIndex?: number
    data: Record<string, unknown>
  }>
  edges: Array<{
    id: string
    source: string
    target: string
    sourceHandle?: string | null
    targetHandle?: string | null
    type?: string
    data: Record<string, unknown>
  }>
  selectedNodeIds: string[]
  selectedEdgeIds: string[]
}

/**
 * Projects live React Flow nodes/edges into a lean AI payload, extracting
 * selection state and stripping transient UI keys and heavy freehand ink paths.
 */
export function prepareGraphForAi(
  nodes: ReadonlyArray<{
    id: string
    type?: string
    selected?: boolean
    position?: { x?: number; y?: number }
    style?: Record<string, unknown> | object
    width?: number
    height?: number
    measured?: { width?: number; height?: number }
    zIndex?: number
    data?: Record<string, unknown>
  }>,
  edges: ReadonlyArray<{
    id: string
    source: string
    target: string
    selected?: boolean
    sourceHandle?: string | null
    targetHandle?: string | null
    type?: string
    data?: Record<string, unknown>
  }>
): PreparedAiGraph {
  const selectedNodeIds: string[] = []
  const leanNodes = nodes.map((n) => {
    if (n.selected) selectedNodeIds.push(n.id)
    const rawData = n.data ?? {}
    const isFreehand = rawData.shape === 'freehand' || n.type === 'freehandNode'
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rawData)) {
      if (k === 'diff' || k === 'seed') continue
      if (isFreehand && k === 'pathData') continue
      if (v !== undefined) data[k] = v
    }
    const resolvedWidth =
      typeof n.width === 'number' && Number.isFinite(n.width)
        ? n.width
        : typeof n.measured?.width === 'number' && Number.isFinite(n.measured.width)
          ? n.measured.width
          : undefined
    const resolvedHeight =
      typeof n.height === 'number' && Number.isFinite(n.height)
        ? n.height
        : typeof n.measured?.height === 'number' && Number.isFinite(n.measured.height)
          ? n.measured.height
          : undefined
    return {
      id: n.id,
      ...(n.type ? { type: n.type } : {}),
      ...(n.position ? { position: { x: n.position.x, y: n.position.y } } : {}),
      ...(n.style ? { style: { ...(n.style as Record<string, unknown>) } } : {}),
      ...(resolvedWidth !== undefined ? { width: resolvedWidth } : {}),
      ...(resolvedHeight !== undefined ? { height: resolvedHeight } : {}),
      ...(typeof n.zIndex === 'number' ? { zIndex: n.zIndex } : {}),
      data,
    }
  })

  const selectedEdgeIds: string[] = []
  const leanEdges = edges.map((e) => {
    if (e.selected) selectedEdgeIds.push(e.id)
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
      ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
      ...(e.type ? { type: e.type } : {}),
      data: { ...(e.data ?? {}) },
    }
  })

  return { nodes: leanNodes, edges: leanEdges, selectedNodeIds, selectedEdgeIds }
}

export function shouldRefitViewportAfterAi(params: {
  previousNodeCount: number
  nextNodeCount: number
  steps?: Array<{ tool: string; status: string }>
}): boolean {
  if (params.previousNodeCount === 0 && params.nextNodeCount > 0) return true
  if (params.nextNodeCount > params.previousNodeCount) return true
  return (params.steps ?? []).some(
    (step) =>
      step.status === 'done' &&
      (step.tool === 'set_architecture' ||
        step.tool === 'auto_layout' ||
        step.tool === 'add_nodes' ||
        step.tool === 'annotate_canvas')
  )
}

export interface AiDefaults {
  modelKey: string
  modelName: string
  effort: 'Low' | 'Medium' | 'High'
}

export interface ActiveCloudflareModelOption {
  modelId: string
  name: string
  tier: 'smart' | 'fast' | 'spec'
}

/** Maps user AppSettings AI preferences into concrete Ghost AI model & effort defaults. */
export function resolveAiDefaults(
  settings?: {
    aiModel?: string
    aiDetailLevel?: string
  },
  activeModels?: ReadonlyArray<ActiveCloudflareModelOption>
): AiDefaults {
  const targetTier: 'smart' | 'fast' | 'spec' =
    settings?.aiModel === 'cf-fast'
      ? 'fast'
      : settings?.aiModel === 'cf-spec'
        ? 'spec'
        : 'smart'

  const matched =
    activeModels?.find((m) => m.tier === targetTier) ??
    activeModels?.find((m) => m.tier === 'smart') ??
    activeModels?.[0]

  const fallbackByTier: Record<'smart' | 'fast' | 'spec', { modelKey: string; modelName: string }> =
    {
      smart: {
        modelKey: '@cf/meta/llama-4-scout-17b-16e-instruct',
        modelName: 'Llama 4 Scout',
      },
      fast: {
        modelKey: '@cf/ibm-granite/granite-4.0-h-micro',
        modelName: 'Granite 4.0 Micro',
      },
      spec: {
        modelKey: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        modelName: 'Llama 3.3 70B',
      },
    }

  const modelKey = matched?.modelId || fallbackByTier[targetTier].modelKey
  const modelName = matched?.name || fallbackByTier[targetTier].modelName
  const effort =
    settings?.aiDetailLevel === 'concise'
      ? 'Low'
      : settings?.aiDetailLevel === 'comprehensive'
        ? 'High'
        : 'Medium'
  return { modelKey, modelName, effort }
}

/** Appends any matched file-context snippets cleanly to the user prompt. */
export function enrichPromptWithAttachments(
  prompt: string,
  attachmentNames?: readonly string[],
  attachedContext: Record<string, string> = {}
): string {
  if (!attachmentNames || attachmentNames.length === 0) return prompt
  const snippets = attachmentNames
    .map((name) => (attachedContext[name] ? `[${name}]\n${attachedContext[name]}` : ''))
    .filter(Boolean)
  if (snippets.length === 0) return prompt
  return `${prompt}\n\nATTACHED CONTEXT:\n${snippets.join('\n\n')}`
}

/** Formats the most recent non-error chat messages for multi-turn Ghost AI context. */
export function buildAiHistoryPayload(
  messages: ReadonlyArray<{ sender: 'user' | 'assistant'; content: string; isError?: boolean }>,
  limit = 4
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .filter((m) => !m.isError)
    .slice(-limit)
    .map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.content,
    }))
}

/** Projects the active canvas DOM center into rounded flow coordinates when mounted. */
export function resolveSurfaceViewportCenter(
  screenToFlowPosition: (pt: { x: number; y: number }) => { x: number; y: number }
): { x: number; y: number } | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const surfaceRect =
      typeof document !== 'undefined'
        ? document.querySelector('[data-canvas-surface="true"]')?.getBoundingClientRect()
        : undefined
    const centerX = surfaceRect ? surfaceRect.left + surfaceRect.width / 2 : window.innerWidth / 2
    const centerY = surfaceRect ? surfaceRect.top + surfaceRect.height / 2 : window.innerHeight / 2
    const flowPt = screenToFlowPosition({ x: centerX, y: centerY })
    if (Number.isFinite(flowPt.x) && Number.isFinite(flowPt.y)) {
      return { x: Math.round(flowPt.x), y: Math.round(flowPt.y) }
    }
  } catch {
    // Ignore when React Flow viewport is not mounted yet.
  }
  return undefined
}
