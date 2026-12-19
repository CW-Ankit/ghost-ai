import { Cpu, Layers, Terminal, type LucideIcon } from 'lucide-react'
import { Attachment01Icon, Cursor01Icon, Layers01Icon } from '@hugeicons/core-free-icons'
import type { JsonObject } from '@liveblocks/client'
import type { Id } from '@/convex/_generated/dataModel'
import type {
  PromptBarCommand,
  PromptBarModel,
  PromptBarSource,
} from '@/features/editor/ai/components/prompt-bar'
import type { StatusMarkStatus } from '@/features/editor/ai/components/status-mark'
import {
  DEFAULT_SPEC_TEMPLATE_KEY,
  SPEC_TEMPLATES,
  type SpecTemplateOption,
} from '@/convex/lib/specTemplates'

export { DEFAULT_SPEC_TEMPLATE_KEY, SPEC_TEMPLATES, type SpecTemplateOption }

export const SPEC_PROMPT_TEMPLATES: PromptBarModel[] = SPEC_TEMPLATES.map((tpl) => ({
  key: tpl.key,
  name: tpl.name,
  tag: tpl.tag,
}))

export const SPEC_SOURCES: PromptBarSource[] = [
  {
    key: 'files',
    name: 'Context file',
    description: 'Attach .md, .txt, or .json brief',
    icon: Attachment01Icon,
    attach: true,
  },
]

export interface ToolStepItem {
  id: string
  tool: string
  label: string
  status: StatusMarkStatus
}

export interface ChatMessage {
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

export interface PreviewSpecState {
  _id: Id<'specs'>
  title: string
  content: string
  filePath: string
}

export interface AiGeneratedNode {
  id: string
  type?: string
  position?: { x?: number; y?: number }
  data?: Record<string, unknown>
  style?: JsonObject
  width?: number
  height?: number
  zIndex?: number
}

export interface AiGeneratedEdge {
  id: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  markerEnd?: JsonObject | string
  data?: Record<string, unknown>
}

export interface AiDesignResult {
  nodes?: AiGeneratedNode[]
  edges?: AiGeneratedEdge[]
  summary?: string
  steps?: ToolStepItem[]
}

export interface PromptSuggestionItem {
  icon: LucideIcon
  label: string
  prompt: string
}

export const CLOUDFLARE_FALLBACK_MODELS: PromptBarModel[] = [
  { key: '@cf/ibm-granite/granite-4.0-h-micro', name: 'Granite 4.0 Micro', tag: 'Fast' },
  { key: '@cf/meta/llama-4-scout-17b-16e-instruct', name: 'Llama 4 Scout', tag: 'Smart' },
  { key: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', name: 'Llama 3.3 70B', tag: 'Spec' },
]

export const EFFORT_LEVELS = ['Low', 'Medium', 'High', 'Extra', 'Max']

export const ARCHITECT_SOURCES: PromptBarSource[] = [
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

export const ARCHITECT_COMMANDS: PromptBarCommand[] = [
  { key: 'architect', name: '/architect', description: 'Generate a new system diagram' },
  { key: 'refine', name: '/refine', description: 'Modify or extend the current canvas' },
  { key: 'frame', name: '/frame', description: 'Group components into an architecture frame' },
  { key: 'layout', name: '/layout', description: 'Auto-arrange nodes cleanly' },
  { key: 'annotate', name: '/annotate', description: 'Add tier headers & notes' },
  { key: 'spec', name: '/spec', description: 'Generate a technical spec from canvas' },
]

export const STARTER_PROMPTS: PromptSuggestionItem[] = [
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

export const REFINEMENT_PROMPTS: PromptSuggestionItem[] = [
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
    prompt: '/layout Arrange the current diagram cleanly and add tier header annotations.',
  },
]
