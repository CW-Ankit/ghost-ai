import { v, ConvexError } from 'convex/values'
import { action } from './_generated/server'
import { internal } from './_generated/api'
import { Id } from './_generated/dataModel'
import {
  ARCHITECT_SYSTEM_PROMPT,
  COMPACT_SPEC_SYSTEM_PROMPT,
  MISTRAL_CANVAS_TOOLS,
  executeCanvasToolCall,
  getEffortConfig,
  normalizeEdge,
  normalizeNode,
  serializeGraphCompact,
  withDefaultNodeStyles,
  type CanvasEdgeLike,
  type CanvasNodeLike,
  type CanvasToolStep,
} from './model/aiTools'

// Models verified callable (200 OK with active rate-limit quota) on the
// configured Mistral API key. ministral-14b-latest and ministral-8b-latest
// both support function calling; codestral-latest serves as a text/spec fallback.
const ALLOWED_MISTRAL_MODELS = new Set([
  'ministral-14b-latest',
  'ministral-8b-latest',
  'ministral-3b-latest',
  'codestral-latest',
  'mistral-code-latest',
])

const LEGACY_MODEL_ALIASES: Record<string, string> = {
  'mistral-small-latest': 'ministral-8b-latest',
  'mistral-small': 'ministral-8b-latest',
  'magistral-small-latest': 'ministral-14b-latest',
  'magistral-small': 'ministral-14b-latest',
}

function resolveMistralModel(requested?: string, fallback = 'ministral-14b-latest'): string {
  if (requested) {
    if (ALLOWED_MISTRAL_MODELS.has(requested)) return requested
    if (requested in LEGACY_MODEL_ALIASES) return LEGACY_MODEL_ALIASES[requested]
  }
  return fallback
}

function nodeLabel(node: CanvasNodeLike | undefined | null): string {
  if (!node) return ''
  if (typeof node.data?.label === 'string' && node.data.label) return node.data.label
  if (typeof node.label === 'string' && node.label) return node.label
  return ''
}

// Fallback offline architectures when MISTRAL_API_KEY is not set
function buildOfflineArchitecture(
  prompt: string,
  currentNodes?: CanvasNodeLike[],
  currentEdges?: CanvasEdgeLike[]
): { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[]; summary: string } {
  const cleanPrompt = prompt.trim()
  const lowerPrompt = cleanPrompt.toLowerCase()
  const hasExisting = Array.isArray(currentNodes) && currentNodes.length > 0

  if (hasExisting) {
    const nodes = [...currentNodes!]
    const edges = [...(currentEdges || [])]

    if (lowerPrompt.includes('remove') || lowerPrompt.includes('delete')) {
      // Handle removal explicitly: when nothing matches, return the canvas
      // unchanged instead of falling through to the add-node heuristics (B11).
      const matchWord = lowerPrompt
        .replace(/(?:remove|delete)\s+(?:the\s+)?/i, '')
        .trim()
        .split(' ')[0]
      const targetIndex = matchWord
        ? nodes.findIndex((n) => {
            const label = nodeLabel(n).toLowerCase()
            return label.includes(matchWord) || String(n.id).toLowerCase().includes(matchWord)
          })
        : -1

      if (targetIndex >= 0) {
        const removedId = nodes[targetIndex].id
        const removedLabel = nodeLabel(nodes[targetIndex]) || removedId
        nodes.splice(targetIndex, 1)
        const updatedEdges = edges.filter((e) => e.source !== removedId && e.target !== removedId)
        return {
          nodes,
          edges: updatedEdges,
          summary: `[Demo Mode] Removed "${removedLabel}" from the architecture. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
        }
      }

      return {
        nodes,
        edges,
        summary: `[Demo Mode] Could not find a component matching "${matchWord || 'that request'}" to remove. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
      }
    }

    let newLabel = 'New Service'
    let newShape = 'pill'
    let newColor = 'blue'
    let edgeLabel = 'Integrates'

    if (lowerPrompt.includes('redis') || lowerPrompt.includes('cache')) {
      newLabel = 'Redis Cache'
      newShape = 'cylinder'
      newColor = 'red'
      edgeLabel = 'Cache Read/Write'
    } else if (
      lowerPrompt.includes('auth') ||
      lowerPrompt.includes('clerk') ||
      lowerPrompt.includes('jwt')
    ) {
      newLabel = 'Auth Service'
      newShape = 'pill'
      newColor = 'purple'
      edgeLabel = 'Validate Auth'
    } else if (
      lowerPrompt.includes('database') ||
      lowerPrompt.includes('postgres') ||
      lowerPrompt.includes('mongo') ||
      lowerPrompt.includes('db')
    ) {
      newLabel = 'Database'
      newShape = 'cylinder'
      newColor = 'green'
      edgeLabel = 'Persist Data'
    } else if (
      lowerPrompt.includes('queue') ||
      lowerPrompt.includes('kafka') ||
      lowerPrompt.includes('rabbitmq') ||
      lowerPrompt.includes('sqs')
    ) {
      newLabel = 'Message Queue (Kafka)'
      newShape = 'rectangle'
      newColor = 'orange'
      edgeLabel = 'Publish Events'
    } else if (
      lowerPrompt.includes('monitor') ||
      lowerPrompt.includes('prometheus') ||
      lowerPrompt.includes('datadog') ||
      lowerPrompt.includes('log')
    ) {
      newLabel = 'Monitoring & Logs'
      newShape = 'rectangle'
      newColor = 'red'
      edgeLabel = 'Telemetry'
    } else if (
      lowerPrompt.includes('worker') ||
      lowerPrompt.includes('cron') ||
      lowerPrompt.includes('job')
    ) {
      newLabel = 'Background Worker'
      newShape = 'pill'
      newColor = 'orange'
      edgeLabel = 'Async Task'
    } else if (lowerPrompt.includes('cdn') || lowerPrompt.includes('cloudflare')) {
      newLabel = 'Edge CDN'
      newShape = 'hexagon'
      newColor = 'teal'
      edgeLabel = 'Edge Cache'
    } else {
      const extracted = cleanPrompt
        .replace(/^add\s+(?:a\s+|an\s+)?/i, '')
        .replace(/\s+(?:to|into)\s+.*$/i, '')
        .trim()
      newLabel = extracted
        ? extracted.charAt(0).toUpperCase() + extracted.slice(1)
        : 'Additional Service'
    }

    let maxX = 100
    let maxY = 100
    for (const n of nodes) {
      const x = n.position?.x ?? 100
      const y = n.position?.y ?? 100
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }

    const newNodeId = `node-added-${Date.now()}`
    const newNode = {
      id: newNodeId,
      type: 'canvasNode',
      position: { x: maxX + 260, y: Math.max(100, maxY - 80) },
      data: {
        label: newLabel,
        shape: newShape,
        color: newColor,
      },
    }

    const primaryNode =
      nodes.find((n) => {
        const label = nodeLabel(n).toLowerCase()
        return label.includes('gateway') || label.includes('service') || label.includes('core')
      }) || nodes[nodes.length - 1]

    const newEdge = {
      id: `edge-added-${Date.now()}`,
      source: primaryNode.id,
      target: newNodeId,
      sourceHandle: 'right-source',
      targetHandle: 'left-target',
      type: 'canvasEdge',
      markerEnd: { type: 'arrowclosed' },
      data: { label: edgeLabel },
    }

    return {
      nodes: [...nodes, newNode],
      edges: [...edges, newEdge],
      summary: `[Demo Mode] Added "${newLabel}" and connected it to "${nodeLabel(primaryNode) || primaryNode.id}". Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
    }
  }

  if (
    lowerPrompt.includes('ai') ||
    lowerPrompt.includes('llm') ||
    lowerPrompt.includes('agent') ||
    lowerPrompt.includes('rag') ||
    lowerPrompt.includes('vector') ||
    lowerPrompt.includes('model')
  ) {
    return {
      nodes: [
        {
          id: 'client-ui',
          type: 'canvasNode',
          position: { x: 80, y: 180 },
          data: { label: 'Web & Chat Interface', shape: 'rectangle', color: 'pink' },
        },
        {
          id: 'api-gw',
          type: 'canvasNode',
          position: { x: 340, y: 180 },
          data: { label: 'API Gateway & Router', shape: 'diamond', color: 'blue' },
        },
        {
          id: 'agent-core',
          type: 'canvasNode',
          position: { x: 600, y: 180 },
          data: { label: 'AI Orchestrator Agent', shape: 'pill', color: 'purple' },
        },
        {
          id: 'vector-db',
          type: 'canvasNode',
          position: { x: 860, y: 60 },
          data: { label: 'Vector Store (pgvector)', shape: 'cylinder', color: 'green' },
        },
        {
          id: 'llm-provider',
          type: 'canvasNode',
          position: { x: 860, y: 280 },
          data: { label: 'LLM Engine (Mistral)', shape: 'hexagon', color: 'purple' },
        },
        {
          id: 'cache-svc',
          type: 'canvasNode',
          position: { x: 600, y: 360 },
          data: { label: 'Prompt & Context Cache', shape: 'cylinder', color: 'red' },
        },
        {
          id: 'eval-trace',
          type: 'canvasNode',
          position: { x: 1100, y: 180 },
          data: { label: 'Observability & Evals', shape: 'rectangle', color: 'orange' },
        },
      ],
      edges: [
        {
          id: 'e1',
          source: 'client-ui',
          target: 'api-gw',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Prompt' },
        },
        {
          id: 'e2',
          source: 'api-gw',
          target: 'agent-core',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Inference' },
        },
        {
          id: 'e3',
          source: 'agent-core',
          target: 'vector-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Similarity Search' },
        },
        {
          id: 'e4',
          source: 'agent-core',
          target: 'llm-provider',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Chat Completion' },
        },
        {
          id: 'e5',
          source: 'agent-core',
          target: 'cache-svc',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Session Cache' },
        },
        {
          id: 'e6',
          source: 'llm-provider',
          target: 'eval-trace',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Trace Spans' },
        },
      ],
      summary: `[Demo Mode] Generated AI & Agentic system architecture. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
    }
  }

  if (
    lowerPrompt.includes('shop') ||
    lowerPrompt.includes('ecommerce') ||
    lowerPrompt.includes('store') ||
    lowerPrompt.includes('order') ||
    lowerPrompt.includes('cart') ||
    lowerPrompt.includes('product') ||
    lowerPrompt.includes('retail') ||
    lowerPrompt.includes('payment')
  ) {
    return {
      nodes: [
        {
          id: 'client',
          type: 'canvasNode',
          position: { x: 380, y: 40 },
          data: { label: 'Web & Mobile Clients', shape: 'rectangle', color: 'pink' },
        },
        {
          id: 'cdn',
          type: 'canvasNode',
          position: { x: 380, y: 160 },
          data: { label: 'Cloudflare CDN / Edge', shape: 'hexagon', color: 'teal' },
        },
        {
          id: 'gateway',
          type: 'canvasNode',
          position: { x: 380, y: 280 },
          data: { label: 'API Gateway', shape: 'diamond', color: 'blue' },
        },
        {
          id: 'auth-service',
          type: 'canvasNode',
          position: { x: 120, y: 420 },
          data: { label: 'Auth Service', shape: 'pill', color: 'purple' },
        },
        {
          id: 'order-service',
          type: 'canvasNode',
          position: { x: 380, y: 420 },
          data: { label: 'Order Service', shape: 'pill', color: 'green' },
        },
        {
          id: 'product-service',
          type: 'canvasNode',
          position: { x: 640, y: 420 },
          data: { label: 'Product Service', shape: 'pill', color: 'blue' },
        },
        {
          id: 'auth-db',
          type: 'canvasNode',
          position: { x: 120, y: 560 },
          data: { label: 'Auth DB (Postgres)', shape: 'cylinder', color: 'purple' },
        },
        {
          id: 'order-db',
          type: 'canvasNode',
          position: { x: 380, y: 560 },
          data: { label: 'Order DB (Postgres)', shape: 'cylinder', color: 'green' },
        },
        {
          id: 'cache',
          type: 'canvasNode',
          position: { x: 640, y: 560 },
          data: { label: 'Redis Cache', shape: 'cylinder', color: 'red' },
        },
        {
          id: 'event-bus',
          type: 'canvasNode',
          position: { x: 380, y: 700 },
          data: { label: 'Event Bus (Kafka)', shape: 'rectangle', color: 'orange' },
        },
        {
          id: 'notification-svc',
          type: 'canvasNode',
          position: { x: 120, y: 700 },
          data: { label: 'Notification Svc', shape: 'pill', color: 'pink' },
        },
        {
          id: 'analytics-svc',
          type: 'canvasNode',
          position: { x: 640, y: 700 },
          data: { label: 'Analytics Engine', shape: 'pill', color: 'teal' },
        },
      ],
      edges: [
        {
          id: 'e1',
          source: 'client',
          target: 'cdn',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'HTTPS' },
        },
        {
          id: 'e2',
          source: 'cdn',
          target: 'gateway',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Reverse Proxy' },
        },
        {
          id: 'e3',
          source: 'gateway',
          target: 'auth-service',
          sourceHandle: 'left-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Validate' },
        },
        {
          id: 'e4',
          source: 'gateway',
          target: 'order-service',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Orders API' },
        },
        {
          id: 'e5',
          source: 'gateway',
          target: 'product-service',
          sourceHandle: 'right-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Catalog API' },
        },
        {
          id: 'e6',
          source: 'auth-service',
          target: 'auth-db',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'User Data' },
        },
        {
          id: 'e7',
          source: 'order-service',
          target: 'order-db',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Transactions' },
        },
        {
          id: 'e8',
          source: 'product-service',
          target: 'cache',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Read / Cache' },
        },
        {
          id: 'e9',
          source: 'order-service',
          target: 'event-bus',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'OrderPlaced' },
        },
        {
          id: 'e10',
          source: 'event-bus',
          target: 'notification-svc',
          sourceHandle: 'left-source',
          targetHandle: 'right-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Subscribe' },
        },
        {
          id: 'e11',
          source: 'event-bus',
          target: 'analytics-svc',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Telemetry' },
        },
      ],
      summary: `[Demo Mode] Generated Microservices E-Commerce architecture. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
    }
  }

  if (
    lowerPrompt.includes('stream') ||
    lowerPrompt.includes('event') ||
    lowerPrompt.includes('kafka') ||
    lowerPrompt.includes('pipeline') ||
    lowerPrompt.includes('analytics') ||
    lowerPrompt.includes('telemetry')
  ) {
    return {
      nodes: [
        {
          id: 'producers',
          type: 'canvasNode',
          position: { x: 60, y: 180 },
          data: { label: 'Event Producers', shape: 'circle', color: 'pink' },
        },
        {
          id: 'ingest-api',
          type: 'canvasNode',
          position: { x: 280, y: 180 },
          data: { label: 'Ingestion Gateway', shape: 'pill', color: 'blue' },
        },
        {
          id: 'message-broker',
          type: 'canvasNode',
          position: { x: 520, y: 180 },
          data: { label: 'Apache Kafka Cluster', shape: 'rectangle', color: 'orange' },
        },
        {
          id: 'stream-proc',
          type: 'canvasNode',
          position: { x: 780, y: 180 },
          data: { label: 'Stream Processor (Flink)', shape: 'diamond', color: 'purple' },
        },
        {
          id: 'realtime-db',
          type: 'canvasNode',
          position: { x: 1040, y: 80 },
          data: { label: 'Time Series DB (ClickHouse)', shape: 'cylinder', color: 'green' },
        },
        {
          id: 'data-lake',
          type: 'canvasNode',
          position: { x: 1040, y: 300 },
          data: { label: 'Data Lake (S3 Storage)', shape: 'cylinder', color: 'teal' },
        },
        {
          id: 'dashboard',
          type: 'canvasNode',
          position: { x: 1280, y: 80 },
          data: { label: 'Live Grafana Dashboard', shape: 'rectangle', color: 'pink' },
        },
        {
          id: 'bi-analytics',
          type: 'canvasNode',
          position: { x: 1280, y: 300 },
          data: { label: 'BI & Batch Query Engine', shape: 'rectangle', color: 'blue' },
        },
      ],
      edges: [
        {
          id: 'ed1',
          source: 'producers',
          target: 'ingest-api',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Produce Events' },
        },
        {
          id: 'ed2',
          source: 'ingest-api',
          target: 'message-broker',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Write Topic' },
        },
        {
          id: 'ed3',
          source: 'message-broker',
          target: 'stream-proc',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Consume Stream' },
        },
        {
          id: 'ed4',
          source: 'stream-proc',
          target: 'realtime-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Aggregations' },
        },
        {
          id: 'ed5',
          source: 'stream-proc',
          target: 'data-lake',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Parquet Snapshots' },
        },
        {
          id: 'ed6',
          source: 'realtime-db',
          target: 'dashboard',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Live Telemetry' },
        },
        {
          id: 'ed7',
          source: 'data-lake',
          target: 'bi-analytics',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Batch Processing' },
        },
      ],
      summary: `[Demo Mode] Generated Event-Driven Streaming & Analytics architecture. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
    }
  }

  if (
    lowerPrompt.includes('serverless') ||
    lowerPrompt.includes('lambda') ||
    lowerPrompt.includes('vercel') ||
    lowerPrompt.includes('cloud') ||
    lowerPrompt.includes('saas')
  ) {
    return {
      nodes: [
        {
          id: 'users',
          type: 'canvasNode',
          position: { x: 60, y: 180 },
          data: { label: 'Web & Mobile Clients', shape: 'circle', color: 'pink' },
        },
        {
          id: 'dns-cdn',
          type: 'canvasNode',
          position: { x: 280, y: 180 },
          data: { label: 'Edge CDN & Firewall', shape: 'hexagon', color: 'purple' },
        },
        {
          id: 'frontend-host',
          type: 'canvasNode',
          position: { x: 520, y: 60 },
          data: { label: 'Static Hosting & Edge', shape: 'rectangle', color: 'teal' },
        },
        {
          id: 'api-gw',
          type: 'canvasNode',
          position: { x: 520, y: 280 },
          data: { label: 'API Gateway', shape: 'diamond', color: 'orange' },
        },
        {
          id: 'auth-provider',
          type: 'canvasNode',
          position: { x: 520, y: 440 },
          data: { label: 'Auth Service (Clerk)', shape: 'diamond', color: 'pink' },
        },
        {
          id: 'serverless-compute',
          type: 'canvasNode',
          position: { x: 760, y: 280 },
          data: { label: 'Serverless Handlers', shape: 'pill', color: 'green' },
        },
        {
          id: 'serverless-db',
          type: 'canvasNode',
          position: { x: 1000, y: 200 },
          data: { label: 'Serverless Postgres (Neon)', shape: 'cylinder', color: 'red' },
        },
        {
          id: 'object-store',
          type: 'canvasNode',
          position: { x: 1000, y: 360 },
          data: { label: 'Vercel Blob Storage', shape: 'cylinder', color: 'teal' },
        },
      ],
      edges: [
        {
          id: 's1',
          source: 'users',
          target: 'dns-cdn',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'HTTPS' },
        },
        {
          id: 's2',
          source: 'dns-cdn',
          target: 'frontend-host',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Edge Cache' },
        },
        {
          id: 's3',
          source: 'dns-cdn',
          target: 'api-gw',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'API Routes' },
        },
        {
          id: 's4',
          source: 'api-gw',
          target: 'auth-provider',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Verify Session' },
        },
        {
          id: 's5',
          source: 'api-gw',
          target: 'serverless-compute',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Invoke Functions' },
        },
        {
          id: 's6',
          source: 'serverless-compute',
          target: 'serverless-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'SQL Queries' },
        },
        {
          id: 's7',
          source: 'serverless-compute',
          target: 'object-store',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Store Assets' },
        },
      ],
      summary: `[Demo Mode] Generated Serverless Cloud Application architecture. Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
    }
  }

  return {
    nodes: [
      {
        id: 'client-apps',
        type: 'canvasNode',
        position: { x: 360, y: 50 },
        data: { label: 'Web & Client Apps', shape: 'rectangle', color: 'pink' },
      },
      {
        id: 'edge-cdn',
        type: 'canvasNode',
        position: { x: 360, y: 170 },
        data: { label: 'Edge CDN & WAF', shape: 'hexagon', color: 'teal' },
      },
      {
        id: 'api-gateway',
        type: 'canvasNode',
        position: { x: 360, y: 290 },
        data: { label: 'API Gateway', shape: 'diamond', color: 'blue' },
      },
      {
        id: 'auth-service',
        type: 'canvasNode',
        position: { x: 120, y: 430 },
        data: { label: 'Identity & Auth Service', shape: 'pill', color: 'purple' },
      },
      {
        id: 'core-service',
        type: 'canvasNode',
        position: { x: 360, y: 430 },
        data: { label: 'Core Business Service', shape: 'pill', color: 'green' },
      },
      {
        id: 'worker-service',
        type: 'canvasNode',
        position: { x: 600, y: 430 },
        data: { label: 'Background Worker', shape: 'pill', color: 'orange' },
      },
      {
        id: 'auth-db',
        type: 'canvasNode',
        position: { x: 120, y: 570 },
        data: { label: 'Auth Database', shape: 'cylinder', color: 'purple' },
      },
      {
        id: 'main-db',
        type: 'canvasNode',
        position: { x: 360, y: 570 },
        data: { label: 'Primary Relational DB', shape: 'cylinder', color: 'green' },
      },
      {
        id: 'cache-store',
        type: 'canvasNode',
        position: { x: 600, y: 570 },
        data: { label: 'In-Memory Cache (Redis)', shape: 'cylinder', color: 'red' },
      },
    ],
    edges: [
      {
        id: 'g1',
        source: 'client-apps',
        target: 'edge-cdn',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'HTTPS' },
      },
      {
        id: 'g2',
        source: 'edge-cdn',
        target: 'api-gateway',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Proxy Request' },
      },
      {
        id: 'g3',
        source: 'api-gateway',
        target: 'auth-service',
        sourceHandle: 'left-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Validate JWT' },
      },
      {
        id: 'g4',
        source: 'api-gateway',
        target: 'core-service',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Route Traffic' },
      },
      {
        id: 'g5',
        source: 'api-gateway',
        target: 'worker-service',
        sourceHandle: 'right-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Dispatch Job' },
      },
      {
        id: 'g6',
        source: 'auth-service',
        target: 'auth-db',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Verify Credentials' },
      },
      {
        id: 'g7',
        source: 'core-service',
        target: 'main-db',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'CRUD Operations' },
      },
      {
        id: 'g8',
        source: 'core-service',
        target: 'cache-store',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Query Cache' },
      },
    ],
    summary: `[Demo Mode] Generated system architecture based on "${cleanPrompt.length > 35 ? cleanPrompt.slice(0, 32) + '...' : cleanPrompt}". Note: Configure MISTRAL_API_KEY in Convex ('npx convex env set MISTRAL_API_KEY <key>') for full LLM-driven generation.`,
  }
}

// Wrapper that gives demo-built nodes the same per-shape default styles as
// LLM-generated nodes so they do not render collapsed on the canvas (B4).
function generateOfflineArchitecture(
  prompt: string,
  currentNodes?: CanvasNodeLike[],
  currentEdges?: CanvasEdgeLike[]
): { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[]; summary: string } {
  const result = buildOfflineArchitecture(prompt, currentNodes, currentEdges)
  return { ...result, nodes: withDefaultNodeStyles(result.nodes) }
}

function generateOfflineSpecMarkdown(nodes: CanvasNodeLike[], edges: CanvasEdgeLike[]): string {
  const primaryService = nodes.find(
    (n) => n.data?.color === 'purple' || n.data?.color === 'blue'
  )
  const systemTitle = primaryService?.data?.label
    ? `${primaryService.data.label} Architecture`
    : 'Distributed System Architecture'

  return `# ${systemTitle} Specification

## 1. Executive Overview
This document specifies the technical architecture for the **${systemTitle}**. The system comprises **${nodes.length} structural components** interconnected via **${edges.length} communication channels**. It is designed for horizontal scalability, fault tolerance, low latency, and secure zero-trust operational boundaries.

## 2. System Components & Topology
The architecture consists of the following key nodes:

| Component | Shape / Role | Classification | Technology Stack Recommendations |
| :--- | :--- | :--- | :--- |
${nodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | ${n.data?.shape || 'Service'} | ${n.data?.color || 'General'} | Modern cloud-native container / microservice |`).join('\n')}

### Component Responsibilities:
${nodes.map((n) => `- **${n.data?.label || n.label || 'Component'}**: Responsible for core domain execution, isolated data validation, and bounded lifecycle management within the topology.`).join('\n')}

## 3. Data Flow & Communication Patterns
Inter-service communication is structured along directed event channels and remote procedure calls:

| Source | Target | Channel Label | Interaction Pattern |
| :--- | :--- | :--- | :--- |
${edges
  .map((e) => {
    const srcNode = nodes.find((n) => n.id === e.source)
    const tgtNode = nodes.find((n) => n.id === e.target)
    const srcName = srcNode?.data?.label || e.source
    const tgtName = tgtNode?.data?.label || e.target
    const label = e.data?.label || e.label || 'Data Transfer'
    return `| ${srcName} | ${tgtName} | ${label} | Asynchronous / REST / gRPC |`
  })
  .join('\n')}

## 4. Security & Access Boundaries
1. **Authentication & Authorization**: Identity tokens (JWT / OIDC) are validated at ingress gateways before requests are forwarded to internal microservices.
2. **Transport Encryption**: All transit traffic enforces TLS 1.3 encryption. Internal microservice mesh communications use mutual TLS (mTLS).
3. **Data Protection at Rest**: Persistent stores and cache layers enforce AES-256 encryption with automated key rotation.
4. **Least Privilege**: Role-based access control (RBAC) is enforced across all internal interfaces and administrative endpoints.

## 5. Non-Functional Requirements & Scalability
- **Availability Target**: 99.99% uptime through multi-AZ redundant deployments and automated health probing.
- **Latency SLAs**: P95 response times under 150ms for synchronous queries; background event ingestion under 50ms.
- **Auto-Scaling**: Horizontal Pod Autoscaling (HPA) triggers on CPU > 70% or queue depth thresholds.
- **Disaster Recovery**: Automated multi-region database backups with RPO < 5 minutes and RTO < 15 minutes.

## 6. Observability & Monitoring
- **Distributed Tracing**: OpenTelemetry spans propagated across all HTTP and event boundaries.
- **Metrics Collection**: Prometheus scraper targeting /metrics endpoints, surfaced through centralized Grafana dashboards.
- **Structured Logging**: JSON-formatted logs with unified trace IDs ingested into centralized log indexing.
`
}

interface MistralToolCall {
  id: string
  function: {
    name: string
    arguments: unknown
  }
}

interface MistralChatResponse {
  content: string
  toolCalls: MistralToolCall[]
}

async function callMistralChat({
  model,
  messages,
  temperature = 0.5,
  maxTokens,
  responseFormat,
  tools,
  toolChoice,
}: {
  model: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  maxTokens?: number
  responseFormat?: { type: 'json_object' }
  tools?: typeof MISTRAL_CANVAS_TOOLS
  toolChoice?: 'auto' | 'any' | 'none'
}): Promise<MistralChatResponse> {
  const apiKey = process.env.MISTRAL_API_KEY
  if (!apiKey) {
    throw new Error(
      'MISTRAL_API_KEY environment variable is not set. Set it with: npx convex env set MISTRAL_API_KEY <your-mistral-api-key>'
    )
  }

  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature,
  }

  if (typeof maxTokens === 'number') {
    payload.max_tokens = maxTokens
  }
  if (responseFormat) {
    payload.response_format = responseFormat
  }
  if (tools && tools.length > 0) {
    payload.tools = tools
    payload.tool_choice = toolChoice || 'auto'
  }

  const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const errorText = await res.text()
    const err = new Error(`Mistral API error (${res.status}): ${errorText}`)
    ;(err as Error & { statusCode?: number }).statusCode = res.status
    throw err
  }

  const data: unknown = await res.json()
  const dataRecord =
    data !== null && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null
  const choices = Array.isArray(dataRecord?.choices) ? dataRecord.choices : []
  const choice =
    choices[0] !== null && typeof choices[0] === 'object' && !Array.isArray(choices[0])
      ? (choices[0] as Record<string, unknown>)
      : null
  const message =
    choice?.message !== null && typeof choice?.message === 'object'
      ? (choice.message as Record<string, unknown>)
      : null
  const finishReason = typeof choice?.finish_reason === 'string' ? choice.finish_reason : null

  // A length-truncated response has cut-off tool-call JSON or markdown; treat
  // it as a failed generation instead of processing garbage (B3).
  if (finishReason === 'length') {
    throw new Error(
      'The AI response was cut off before completion (token limit reached). Try a lower effort level or a simpler request.'
    )
  }

  let content = ''
  if (typeof message?.content === 'string') {
    content = message.content.trim()
  } else if (Array.isArray(message?.content)) {
    content = (message.content as unknown[])
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          const textVal = (part as { text?: unknown }).text
          return typeof textVal === 'string' ? textVal : ''
        }
        return ''
      })
      .join('')
      .trim()
  }
  const rawToolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : []
  const toolCalls: MistralToolCall[] = []
  for (const raw of rawToolCalls) {
    if (raw === null || typeof raw !== 'object') continue
    const record = raw as Record<string, unknown>
    const fn =
      record.function !== null && typeof record.function === 'object'
        ? (record.function as Record<string, unknown>)
        : null
    const name = typeof fn?.name === 'string' ? fn.name : null
    if (!name) continue
    toolCalls.push({
      id: typeof record.id === 'string' ? record.id : `call-${toolCalls.length}`,
      function: { name, arguments: fn?.arguments },
    })
  }

  if (!content && toolCalls.length === 0) {
    throw new Error('Mistral AI returned an empty response')
  }

  return { content, toolCalls }
}

function isMistralFallbackStatus(error: unknown): boolean {
  const status = (error as { statusCode?: number } | null)?.statusCode
  // 404 covers retired model aliases; the free tier also rejects paid models with 403.
  if (status === 401 || status === 402 || status === 403 || status === 404 || status === 429) return true
  const msg = error instanceof Error ? error.message : String(error)
  return (
    msg.includes('Mistral API error (401)') ||
    msg.includes('Mistral API error (402)') ||
    msg.includes('Mistral API error (403)') ||
    msg.includes('Mistral API error (404)') ||
    msg.includes('Mistral API error (429)')
  )
}

export const generateDesign = action({
  args: {
    projectId: v.id('projects'),
    prompt: v.string(),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
    currentNodes: v.optional(v.array(v.any())),
    currentEdges: v.optional(v.array(v.any())),
    history: v.optional(
      v.array(
        v.object({
          role: v.union(v.literal('user'), v.literal('assistant')),
          content: v.string(),
        })
      )
    ),
  },
  handler: async (ctx, args) => {
    const cleanPrompt = args.prompt.trim()
    if (!cleanPrompt) {
      throw new ConvexError('Prompt cannot be empty')
    }

    const access = await ctx.runQuery(internal.projects.verifyMemberAccess, {
      projectId: args.projectId,
    })
    if (!access.ok) {
      throw new ConvexError(access.error)
    }

    const taskRunId: Id<'taskRuns'> = await ctx.runMutation(internal.taskRuns.insertTaskRun, {
      projectId: args.projectId,
      type: 'design',
      prompt: cleanPrompt,
      initiatedByEmail: (await ctx.auth.getUserIdentity())?.email,
    })

    const selectedModel = resolveMistralModel(args.model, 'ministral-14b-latest')
    const effortConfig = getEffortConfig(args.effort)

    try {
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'running',
      })

      const hasExistingNodes = Array.isArray(args.currentNodes) && args.currentNodes.length > 0
      // Null means "nothing to apply" (chat-only reply); the client skips
      // re-applying the canvas when nodes/edges are absent (B10).
      let graph: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } | null = null
      let summary = ''
      let steps: CanvasToolStep[] = []

      if (!process.env.MISTRAL_API_KEY) {
        const offlineResult = generateOfflineArchitecture(
          cleanPrompt,
          args.currentNodes,
          args.currentEdges
        )
        graph = { nodes: offlineResult.nodes, edges: offlineResult.edges }
        summary = offlineResult.summary
        steps = [
          {
            id: 'offline-1',
            tool: hasExistingNodes ? 'update_nodes' : 'set_architecture',
            label: hasExistingNodes
              ? `Refined canvas (${offlineResult.nodes.length} nodes)`
              : `Synthesized ${offlineResult.nodes.length} nodes & ${offlineResult.edges.length} edges`,
            status: 'done',
          },
        ]
      } else {
        const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
          {
            role: 'system',
            content: ARCHITECT_SYSTEM_PROMPT,
          },
        ]

        if (hasExistingNodes) {
          const compactGraph = serializeGraphCompact(args.currentNodes!, args.currentEdges || [])
          messages.push({
            role: 'user',
            content: `CANVAS:\n${compactGraph}`,
          })
        }

        if (args.history && args.history.length > 0) {
          for (const msg of args.history.slice(-4)) {
            if (msg.content && msg.content.trim()) {
              messages.push({
                role: msg.role,
                content: msg.content.trim().slice(0, 240),
              })
            }
          }
        }

        const userInstruction = effortConfig.detailHint
          ? `${cleanPrompt}\n[Guidance: ${effortConfig.detailHint}]`
          : cleanPrompt

        messages.push({
          role: 'user',
          content: userInstruction,
        })

        try {
          let response: MistralChatResponse
          try {
            response = await callMistralChat({
              model: selectedModel,
              messages,
              temperature: effortConfig.temperature,
              maxTokens: effortConfig.maxTokens,
              tools: MISTRAL_CANVAS_TOOLS,
              toolChoice: 'auto',
            })
          } catch (primaryErr) {
            if (!isMistralFallbackStatus(primaryErr) || selectedModel === 'ministral-8b-latest') {
              throw primaryErr
            }
            response = await callMistralChat({
              model: 'ministral-8b-latest',
              messages,
              temperature: effortConfig.temperature,
              maxTokens: effortConfig.maxTokens,
              tools: MISTRAL_CANVAS_TOOLS,
              toolChoice: 'auto',
            })
          }

          let workingState: { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[] } = {
            nodes: hasExistingNodes ? [...args.currentNodes!] : [],
            edges: hasExistingNodes ? [...(args.currentEdges || [])] : [],
          }

          if (response.toolCalls.length > 0) {
            const summaries: string[] = []
            // Each tool call is isolated: one malformed or failing step is
            // marked failed and generation continues with the valid steps (B3).
            response.toolCalls.forEach((tc, idx) => {
              const toolName = tc.function?.name || `unknown-${idx}`
              try {
                const executed = executeCanvasToolCall(
                  workingState,
                  toolName,
                  tc.function?.arguments,
                  idx
                )
                workingState = executed.state
                steps.push(executed.step)
                if (executed.summary) summaries.push(executed.summary)
              } catch (toolErr) {
                const detail = toolErr instanceof Error ? toolErr.message : String(toolErr)
                steps.push({
                  id: `step-${idx}-${toolName}`,
                  tool: toolName,
                  label: `Tool call ${toolName} failed`,
                  status: 'failed',
                  detail,
                })
              }
            })
            graph = { nodes: workingState.nodes, edges: workingState.edges }
            summary =
              response.content ||
              summaries[0] ||
              steps.map((s) => s.label).join('. ')
          } else if (response.content) {
            // Try JSON fallback first in case the model returned raw JSON instead of tool calls
            let jsonText = response.content
            if (jsonText.startsWith('```')) {
              jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
            }

            let parsed: Record<string, unknown> | null = null
            if (jsonText.trim().startsWith('{')) {
              try {
                const untyped: unknown = JSON.parse(jsonText)
                parsed =
                  untyped !== null && typeof untyped === 'object' && !Array.isArray(untyped)
                    ? (untyped as Record<string, unknown>)
                    : null
              } catch {
                parsed = null
              }
            }

            if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
              const parsedNodes = (parsed.nodes as unknown[]).map((node, index) =>
                normalizeNode(node, index)
              )
              const parsedEdges = (parsed.edges as unknown[]).map((edge, index) =>
                normalizeEdge(edge, index)
              )
              graph = { nodes: parsedNodes, edges: parsedEdges }
              summary =
                (typeof parsed.summary === 'string' && parsed.summary) ||
                (hasExistingNodes
                  ? 'Updated canvas architecture'
                  : 'Generated initial system architecture')
              steps = [
                {
                  id: 'json-fallback',
                  tool: 'set_architecture',
                  label: `Applied ${parsedNodes.length} nodes & ${parsedEdges.length} edges`,
                  status: 'done',
                },
              ]
            } else {
              // Conversational response (e.g. "what can you do?" or explaining the
              // diagram): return without nodes/edges so the client does not
              // re-apply the unchanged canvas (B10).
              summary = response.content
              steps = [
                {
                  id: 'chat-reply',
                  tool: 'respond',
                  label: 'Answered without modifying canvas',
                  status: 'done',
                },
              ]
            }
          }
        } catch (mistralErr) {
          if (!isMistralFallbackStatus(mistralErr)) throw mistralErr
          const errMsg = mistralErr instanceof Error ? mistralErr.message : String(mistralErr)
          console.warn(
            'Mistral API unavailable, falling back to offline design generator:',
            errMsg
          )
          const offlineResult = generateOfflineArchitecture(
            cleanPrompt,
            args.currentNodes,
            args.currentEdges
          )
          graph = { nodes: offlineResult.nodes, edges: offlineResult.edges }
          summary = offlineResult.summary.replace(
            /Note: Configure MISTRAL_API_KEY.*$/,
            `Mistral API returned an error (${errMsg}). Used local fallback.`
          )
          steps = [
            {
              id: 'offline-fallback',
              tool: 'set_architecture',
              label: `Fallback: ${offlineResult.nodes.length} nodes & ${offlineResult.edges.length} edges`,
              status: 'done',
            },
          ]
        }
      }

      const baseResult = { summary, steps, model: selectedModel }
      // nodes/edges stay absent for chat-only replies; the client skips
      // applying the canvas when they are missing (B10).
      const resultPayload: {
        summary: string
        steps: CanvasToolStep[]
        model: string
        nodes?: CanvasNodeLike[]
        edges?: CanvasEdgeLike[]
      } = graph ? { ...baseResult, nodes: graph.nodes, edges: graph.edges } : baseResult

      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'completed',
        result: resultPayload,
      })

      return { taskRunId, ...resultPayload }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error during design generation'
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'failed',
        error: errorMessage,
      })
      throw error
    }
  },
})

/**
 * Canonical origin of the Next.js app that owns /api/specs/upload (B1).
 * Configured server-side in the Convex env so a client can never influence
 * where the internal secret is sent:
 *   npx convex env set NEXT_PUBLIC_APP_URL https://app.example.com
 */
function resolveUploadOrigin(): string | null {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim()
  if (!configured) return null
  try {
    const url = new URL(configured)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null
  } catch {
    return null
  }
}

export const generateSpec = action({
  args: {
    projectId: v.id('projects'),
    nodes: v.array(v.any()),
    edges: v.array(v.any()),
    // Deprecated and ignored: kept accepted for backward compatibility with
    // existing clients. The upload base is resolved server-side (B1).
    siteUrl: v.optional(v.string()),
    model: v.optional(v.string()),
    effort: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!args.nodes || args.nodes.length === 0) {
      throw new ConvexError('Canvas must contain at least one node to generate a specification')
    }

    const access = await ctx.runQuery(internal.projects.verifyMemberAccess, {
      projectId: args.projectId,
    })
    if (!access.ok) {
      throw new ConvexError(access.error)
    }

    const taskRunId: Id<'taskRuns'> = await ctx.runMutation(internal.taskRuns.insertTaskRun, {
      projectId: args.projectId,
      type: 'spec',
      prompt: 'Generate technical specification from canvas graph',
      initiatedByEmail: (await ctx.auth.getUserIdentity())?.email,
    })

    const primaryModel = resolveMistralModel(args.model, 'ministral-14b-latest')
    const effortConfig = getEffortConfig(args.effort)

    try {
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'running',
      })

      let markdown = ''
      if (!process.env.MISTRAL_API_KEY) {
        markdown = generateOfflineSpecMarkdown(args.nodes, args.edges)
      } else {
        const graphDescription = serializeGraphCompact(args.nodes, args.edges)
        const specMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
          {
            role: 'system',
            content: COMPACT_SPEC_SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: `GRAPH:\n${graphDescription}`,
          },
        ]

        const specCandidates = Array.from(
          new Set([primaryModel, 'ministral-8b-latest', 'codestral-latest'])
        )

        let lastErr: unknown = null
        for (const candidateModel of specCandidates) {
          try {
            const res = await callMistralChat({
              model: candidateModel,
              messages: specMessages,
              temperature: 0.45,
              maxTokens: Math.max(2048, effortConfig.maxTokens),
            })
            markdown = res.content
            lastErr = null
            break
          } catch (err) {
            if (!isMistralFallbackStatus(err)) throw err
            lastErr = err
          }
        }

        if (!markdown) {
          console.warn('Mistral API unavailable, falling back to offline spec generator:', lastErr)
          markdown = generateOfflineSpecMarkdown(args.nodes, args.edges)
        }
      }

      const specId = `spec-${Date.now()}`
      const title = extractSpecTitle(markdown)

      let blobUrl = `data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`

      // Only upload to the server-configured origin; never to a
      // client-supplied URL, so the internal secret cannot be exfiltrated
      // and the action cannot be used for SSRF (B1).
      const uploadOrigin = resolveUploadOrigin()
      try {
        if (uploadOrigin) {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' }
          if (process.env.CONVEX_INTERNAL_SECRET) {
            headers['x-internal-secret'] = process.env.CONVEX_INTERNAL_SECRET
          }

          const uploadResponse = await fetch(`${uploadOrigin}/api/specs/upload`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              projectId: args.projectId,
              specId,
              content: markdown,
            }),
          })

          if (uploadResponse.ok) {
            const { blobUrl: uploadedUrl } = await uploadResponse.json()
            if (uploadedUrl) {
              blobUrl = uploadedUrl
            }
          }
        }
      } catch (uploadErr) {
        console.warn('Spec upload to configured app URL failed, using data URI fallback:', uploadErr)
      }

      const specDocId: Id<'specs'> = await ctx.runMutation(internal.taskRuns.insertSpec, {
        projectId: args.projectId,
        taskRunId,
        title,
        filePath: blobUrl,
      })

      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'completed',
        result: { specId: specDocId, clientSpecId: specId, title, filePath: blobUrl, markdown },
      })

      return { taskRunId, specId: specDocId, title, filePath: blobUrl, markdown }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error during spec generation'
      await ctx.runMutation(internal.taskRuns.patchTaskRun, {
        taskRunId,
        status: 'failed',
        error: errorMessage,
      })
      throw error
    }
  },
})

function extractSpecTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m)
  if (match) return match[1].trim()
  return 'System Architecture Specification'
}
