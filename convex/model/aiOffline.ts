import {
  executeCanvasToolCall,
  withDefaultNodeStyles,
  type CanvasEdgeLike,
  type CanvasNodeLike,
} from './aiTools'
import { resolveSpecTemplate } from '../lib/specTemplates'

function nodeLabel(node: CanvasNodeLike | undefined | null): string {
  if (!node) return ''
  if (typeof node.data?.label === 'string' && node.data.label) return node.data.label
  if (typeof node.label === 'string' && node.label) return node.label
  return ''
}

function buildOfflineArchitecture(
  prompt: string,
  currentNodes?: CanvasNodeLike[],
  currentEdges?: CanvasEdgeLike[],
  selectedNodeIds?: string[],
  viewportCenter?: { x: number; y: number }
): { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[]; summary: string } {
  const cleanPrompt = prompt.trim()
  const lowerPrompt = cleanPrompt.toLowerCase()
  const hasExisting = Array.isArray(currentNodes) && currentNodes.length > 0
  const selectedSet = new Set(selectedNodeIds ?? [])

  if (hasExisting) {
    const nodes = [...currentNodes!]
    const edges = [...(currentEdges || [])]

    if (
      lowerPrompt.startsWith('/layout') ||
      lowerPrompt.includes('auto-layout') ||
      lowerPrompt.includes('auto layout') ||
      lowerPrompt.includes('arrange')
    ) {
      const direction = lowerPrompt.includes('tb') || lowerPrompt.includes('vertical') ? 'TB' : 'LR'
      const laidOut = executeCanvasToolCall(
        { nodes, edges },
        'auto_layout',
        {
          direction,
          ...(selectedSet.size > 1 ? { nodeIds: Array.from(selectedSet) } : {}),
        },
        0
      )
      return {
        nodes: laidOut.state.nodes,
        edges: laidOut.state.edges,
        summary: `[Demo Mode] Auto-arranged canvas (${direction}). Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
      }
    }

    if (
      lowerPrompt.startsWith('/frame') ||
      lowerPrompt.includes('group in frame') ||
      lowerPrompt.includes('wrap in frame') ||
      lowerPrompt.includes('add frame')
    ) {
      const targetIds =
        selectedSet.size > 0
          ? Array.from(selectedSet)
          : nodes
              .filter(
                (n) =>
                  n.data?.shape !== 'frame' &&
                  n.data?.shape !== 'text' &&
                  n.data?.shape !== 'freehand'
              )
              .map((n) => n.id)
      const frameRes = executeCanvasToolCall(
        { nodes, edges },
        'add_nodes',
        {
          nodes: [
            {
              id: `frame-${Date.now()}`,
              label: 'Architecture Boundary',
              shape: 'frame',
              color: 'teal',
              encloseIds: targetIds,
            },
          ],
        },
        0
      )
      return {
        nodes: frameRes.state.nodes,
        edges: frameRes.state.edges,
        summary: `[Demo Mode] Grouped ${targetIds.length} nodes into an Architecture Frame. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
      }
    }

    if (lowerPrompt.includes('remove') || lowerPrompt.includes('delete')) {
      const matchWord = lowerPrompt
        .replace(/(?:remove|delete)\s+(?:the\s+)?/i, '')
        .trim()
        .split(' ')[0]

      if (
        selectedSet.size > 0 &&
        (!matchWord || matchWord === 'selected' || matchWord === 'selection')
      ) {
        const rem = executeCanvasToolCall(
          { nodes, edges },
          'remove_nodes',
          { nodeIds: Array.from(selectedSet) },
          0
        )
        return {
          nodes: rem.state.nodes,
          edges: rem.state.edges,
          summary: `[Demo Mode] Removed ${selectedSet.size} selected node(s) from the architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
        }
      }

      const targetIndex = matchWord
        ? nodes.findIndex((n) => {
            const label = nodeLabel(n).toLowerCase()
            return label.includes(matchWord) || String(n.id).toLowerCase().includes(matchWord)
          })
        : -1

      if (targetIndex >= 0) {
        const targetNode = nodes[targetIndex]
        const targetLabel = nodeLabel(targetNode) || targetNode.id
        if (targetNode.data?.locked) {
          return {
            nodes,
            edges,
            summary: `[Demo Mode] "${targetLabel}" is locked and cannot be removed. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
          }
        }
        const rem = executeCanvasToolCall(
          { nodes, edges },
          'remove_nodes',
          { nodeIds: [targetNode.id], respectLocked: true },
          0
        )
        return {
          nodes: rem.state.nodes,
          edges: rem.state.edges,
          summary: `[Demo Mode] Removed "${targetLabel}" from the architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
        }
      }

      return {
        nodes,
        edges,
        summary: `[Demo Mode] Could not find a component matching "${matchWord || 'that request'}" to remove. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
    const selectedAnchor =
      selectedSet.size > 0
        ? nodes.find((n) => selectedSet.has(n.id) && n.data?.shape !== 'frame')
        : undefined
    const primaryNode =
      selectedAnchor ||
      nodes.find((n) => {
        const label = nodeLabel(n).toLowerCase()
        return label.includes('gateway') || label.includes('service') || label.includes('core')
      }) ||
      nodes[nodes.length - 1]

    const hasVp =
      viewportCenter && Number.isFinite(viewportCenter.x) && Number.isFinite(viewportCenter.y)
    const targetX = hasVp ? Math.round(viewportCenter.x - 75) : maxX + 260
    const targetY = hasVp ? Math.round(viewportCenter.y - 35) : Math.max(100, maxY - 80)
    const addedRes = executeCanvasToolCall(
      { nodes, edges },
      'add_nodes',
      {
        nodes: [
          {
            id: newNodeId,
            label: newLabel,
            shape: newShape,
            color: newColor,
            ...(hasVp || !selectedAnchor ? { x: targetX, y: targetY } : {}),
          },
        ],
      },
      0,
      { viewportCenter }
    )
    const connectedRes = executeCanvasToolCall(
      addedRes.state,
      'connect_nodes',
      {
        edges: [
          {
            id: `edge-added-${Date.now()}`,
            source: primaryNode.id,
            target: newNodeId,
            label: edgeLabel,
            arrowType: 'arrow',
          },
        ],
      },
      1
    )

    return {
      nodes: connectedRes.state.nodes,
      edges: connectedRes.state.edges,
      summary: `[Demo Mode] Added "${newLabel}" and connected it to "${nodeLabel(primaryNode) || primaryNode.id}". Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
          data: { label: 'LLM Engine (Ghost AI)', shape: 'hexagon', color: 'purple' },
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
          data: { label: 'Prompt', arrowType: 'arrow' },
        },
        {
          id: 'e2',
          source: 'api-gw',
          target: 'agent-core',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Inference', arrowType: 'arrow' },
        },
        {
          id: 'e3',
          source: 'agent-core',
          target: 'vector-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Similarity Search', arrowType: 'arrow' },
        },
        {
          id: 'e4',
          source: 'agent-core',
          target: 'llm-provider',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Chat Completion', arrowType: 'arrow' },
        },
        {
          id: 'e5',
          source: 'agent-core',
          target: 'cache-svc',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Session Cache', arrowType: 'arrow' },
        },
        {
          id: 'e6',
          source: 'llm-provider',
          target: 'eval-trace',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Trace Spans', arrowType: 'arrow' },
        },
      ],
      summary: `[Demo Mode] Generated AI & Agentic system architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
          data: { label: 'HTTPS', arrowType: 'arrow' },
        },
        {
          id: 'e2',
          source: 'cdn',
          target: 'gateway',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Reverse Proxy', arrowType: 'arrow' },
        },
        {
          id: 'e3',
          source: 'gateway',
          target: 'auth-service',
          sourceHandle: 'left-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Validate', arrowType: 'arrow' },
        },
        {
          id: 'e4',
          source: 'gateway',
          target: 'order-service',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Orders API', arrowType: 'arrow' },
        },
        {
          id: 'e5',
          source: 'gateway',
          target: 'product-service',
          sourceHandle: 'right-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Catalog API', arrowType: 'arrow' },
        },
        {
          id: 'e6',
          source: 'auth-service',
          target: 'auth-db',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'User Data', arrowType: 'arrow' },
        },
        {
          id: 'e7',
          source: 'order-service',
          target: 'order-db',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Transactions', arrowType: 'arrow' },
        },
        {
          id: 'e8',
          source: 'product-service',
          target: 'cache',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Read / Cache', arrowType: 'arrow' },
        },
        {
          id: 'e9',
          source: 'order-service',
          target: 'event-bus',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'OrderPlaced', arrowType: 'arrow' },
        },
        {
          id: 'e10',
          source: 'event-bus',
          target: 'notification-svc',
          sourceHandle: 'left-source',
          targetHandle: 'right-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Subscribe', arrowType: 'arrow' },
        },
        {
          id: 'e11',
          source: 'event-bus',
          target: 'analytics-svc',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Telemetry', arrowType: 'arrow' },
        },
      ],
      summary: `[Demo Mode] Generated Microservices E-Commerce architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
          data: { label: 'Produce Events', arrowType: 'arrow' },
        },
        {
          id: 'ed2',
          source: 'ingest-api',
          target: 'message-broker',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Write Topic', arrowType: 'arrow' },
        },
        {
          id: 'ed3',
          source: 'message-broker',
          target: 'stream-proc',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Consume Stream', arrowType: 'arrow' },
        },
        {
          id: 'ed4',
          source: 'stream-proc',
          target: 'realtime-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Aggregations', arrowType: 'arrow' },
        },
        {
          id: 'ed5',
          source: 'stream-proc',
          target: 'data-lake',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Parquet Snapshots', arrowType: 'arrow' },
        },
        {
          id: 'ed6',
          source: 'realtime-db',
          target: 'dashboard',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Live Telemetry', arrowType: 'arrow' },
        },
        {
          id: 'ed7',
          source: 'data-lake',
          target: 'bi-analytics',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Batch Processing', arrowType: 'arrow' },
        },
      ],
      summary: `[Demo Mode] Generated Event-Driven Streaming & Analytics architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
          data: { label: 'HTTPS', arrowType: 'arrow' },
        },
        {
          id: 's2',
          source: 'dns-cdn',
          target: 'frontend-host',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Edge Cache', arrowType: 'arrow' },
        },
        {
          id: 's3',
          source: 'dns-cdn',
          target: 'api-gw',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'API Routes', arrowType: 'arrow' },
        },
        {
          id: 's4',
          source: 'api-gw',
          target: 'auth-provider',
          sourceHandle: 'bottom-source',
          targetHandle: 'top-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Verify Session', arrowType: 'arrow' },
        },
        {
          id: 's5',
          source: 'api-gw',
          target: 'serverless-compute',
          sourceHandle: 'right-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Invoke Functions', arrowType: 'arrow' },
        },
        {
          id: 's6',
          source: 'serverless-compute',
          target: 'serverless-db',
          sourceHandle: 'top-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'SQL Queries', arrowType: 'arrow' },
        },
        {
          id: 's7',
          source: 'serverless-compute',
          target: 'object-store',
          sourceHandle: 'bottom-source',
          targetHandle: 'left-target',
          type: 'canvasEdge',
          markerEnd: { type: 'arrowclosed' },
          data: { label: 'Store Assets', arrowType: 'arrow' },
        },
      ],
      summary: `[Demo Mode] Generated Serverless Cloud Application architecture. Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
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
        data: { label: 'HTTPS', arrowType: 'arrow' },
      },
      {
        id: 'g2',
        source: 'edge-cdn',
        target: 'api-gateway',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Proxy Request', arrowType: 'arrow' },
      },
      {
        id: 'g3',
        source: 'api-gateway',
        target: 'auth-service',
        sourceHandle: 'left-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Validate JWT', arrowType: 'arrow' },
      },
      {
        id: 'g4',
        source: 'api-gateway',
        target: 'core-service',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Route Traffic', arrowType: 'arrow' },
      },
      {
        id: 'g5',
        source: 'api-gateway',
        target: 'worker-service',
        sourceHandle: 'right-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Dispatch Job', arrowType: 'arrow' },
      },
      {
        id: 'g6',
        source: 'auth-service',
        target: 'auth-db',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Verify Credentials', arrowType: 'arrow' },
      },
      {
        id: 'g7',
        source: 'core-service',
        target: 'main-db',
        sourceHandle: 'bottom-source',
        targetHandle: 'top-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'CRUD Operations', arrowType: 'arrow' },
      },
      {
        id: 'g8',
        source: 'core-service',
        target: 'cache-store',
        sourceHandle: 'right-source',
        targetHandle: 'left-target',
        type: 'canvasEdge',
        markerEnd: { type: 'arrowclosed' },
        data: { label: 'Query Cache', arrowType: 'arrow' },
      },
    ],
    summary: `[Demo Mode] Generated system architecture based on "${cleanPrompt.length > 35 ? cleanPrompt.slice(0, 32) + '...' : cleanPrompt}". Note: Configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Convex ('npx convex env set CLOUDFLARE_ACCOUNT_ID <id>' and 'npx convex env set CLOUDFLARE_API_TOKEN <token>') for full LLM-driven generation.`,
  }
}

/** Synthesizes a styled starter or modified architecture graph when no LLM key is active. */
export function generateOfflineArchitecture(
  prompt: string,
  currentNodes?: CanvasNodeLike[],
  currentEdges?: CanvasEdgeLike[],
  selectedNodeIds?: string[],
  viewportCenter?: { x: number; y: number }
): { nodes: CanvasNodeLike[]; edges: CanvasEdgeLike[]; summary: string } {
  const result = buildOfflineArchitecture(
    prompt,
    currentNodes,
    currentEdges,
    selectedNodeIds,
    viewportCenter
  )
  return { ...result, nodes: withDefaultNodeStyles(result.nodes) }
}

/** Synthesizes a structured Markdown technical specification directly from the canvas graph. */
export function generateOfflineSpecMarkdown(
  nodes: CanvasNodeLike[],
  edges: CanvasEdgeLike[],
  options?: { template?: string; instructions?: string }
): string {
  const serviceNodes = nodes.filter(
    (n) => n.data?.shape !== 'freehand' && n.data?.shape !== 'text' && n.data?.shape !== 'frame'
  )
  const frameNodes = nodes.filter((n) => n.data?.shape === 'frame')
  const specNodes = serviceNodes.length > 0 ? serviceNodes : nodes

  const primaryService = specNodes.find(
    (n) => n.data?.color === 'purple' || n.data?.color === 'blue'
  )
  const systemTitle = primaryService?.data?.label
    ? `${primaryService.data.label} Architecture`
    : 'Distributed System Architecture'

  const template = resolveSpecTemplate(options?.template)
  const cleanInstructions = options?.instructions?.trim()
  const focusNote = cleanInstructions
    ? `\n> **Custom Focus:** ${cleanInstructions}\n`
    : ''

  const boundarySection =
    frameNodes.length > 0
      ? `\n### Logical Boundaries & Tiers\n${frameNodes.map((f) => `- **${nodeLabel(f) || 'Boundary Frame'}**: Isolated operational tier / deployment boundary.`).join('\n')}\n`
      : ''

  if (template.key === 'security-review') {
    return `# ${systemTitle} — Security & Threat Model
${focusNote}
## 1. Scope & Trust Boundaries
This security specification evaluates **${specNodes.length} system components**${frameNodes.length > 0 ? ` across **${frameNodes.length} trust zones**` : ''} and **${edges.length} data channels**.
${boundarySection}
## 2. STRIDE Threat Matrix

| Component | Primary Exposure | Mitigation Strategy | Control Layer |
| :--- | :--- | :--- | :--- |
${specNodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | Spoofing / Tampering | OIDC JWT validation, strict schema checks, least-privilege IAM | Ingress & Service Mesh |`).join('\n')}

## 3. Channel Encryption & AuthZ

| Source | Target | Channel | Transport & Auth Control |
| :--- | :--- | :--- | :--- |
${edges
  .map((e) => {
    const srcNode = nodes.find((n) => n.id === e.source)
    const tgtNode = nodes.find((n) => n.id === e.target)
    const srcName = srcNode?.data?.label || e.source
    const tgtName = tgtNode?.data?.label || e.target
    const label = e.data?.label || e.label || 'Data Transfer'
    return `| ${srcName} | ${tgtName} | ${label} | TLS 1.3 / mTLS + Scoped Token |`
  })
  .join('\n')}

## 4. Secrets, Audit & Compliance
- **Secrets Management**: Rotate signing keys and service credentials via managed KMS every 90 days.
- **Data at Rest**: Enforce AES-256 encryption with envelope keys per storage boundary.
- **Audit Logging**: Emit immutable structured audit events with correlation IDs across all state mutations.
`
  }

  if (template.key === 'api-contracts') {
    return `# ${systemTitle} — API & Data Contracts
${focusNote}
## 1. Service Interface Overview
Defines synchronous API boundaries and asynchronous event contracts across **${specNodes.length} components** and **${edges.length} integrations**.

## 2. Integration Contracts

| Producer | Consumer | Channel / Operation | Delivery Semantics |
| :--- | :--- | :--- | :--- |
${edges
  .map((e) => {
    const srcNode = nodes.find((n) => n.id === e.source)
    const tgtNode = nodes.find((n) => n.id === e.target)
    const srcName = srcNode?.data?.label || e.source
    const tgtName = tgtNode?.data?.label || e.target
    const label = e.data?.label || e.label || 'Request / Event'
    return `| ${srcName} | ${tgtName} | ${label} | Idempotent / At-least-once |`
  })
  .join('\n')}

## 3. Component Data Ownership

| Component | Role | Ownership Scope | Consistency Model |
| :--- | :--- | :--- | :--- |
${specNodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | ${n.data?.shape || 'Service'} | Bounded domain state | Strong local / Eventual cross-service |`).join('\n')}

## 4. Versioning & Error Envelope
\`\`\`json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable failure summary",
    "requestId": "req_01J..."
  }
}
\`\`\`
`
  }

  if (template.key === 'infra-runbook') {
    return `# ${systemTitle} — Infrastructure & Runbook
${focusNote}
## 1. Deployment Topology
Operational deployment plan covering **${specNodes.length} runtime services** and **${edges.length} network links**.
${boundarySection}
## 2. Scaling & Capacity Targets

| Component | Tier | Scaling Trigger | Failover Strategy |
| :--- | :--- | :--- | :--- |
${specNodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | ${n.data?.color || 'default'} | CPU > 70% or P95 > 150ms | Multi-AZ active-active replicas |`).join('\n')}

## 3. SLOs & Recovery Objectives
- **Availability**: 99.95% monthly uptime across primary user journeys.
- **RPO / RTO**: RPO < 5 minutes via continuous WAL archiving; RTO < 15 minutes via automated promotion.

## 4. Incident Triage Checklist
1. Verify health endpoints and error budgets across edge ingress and downstream datastores.
2. Inspect trace spans and queue consumer lag for saturation bottlenecks.
3. Trigger traffic drain or fallback circuit-breaker if downstream latency exceeds 500ms.
`
  }

  if (template.key === 'adr-brief') {
    return `# ADR: ${systemTitle}
${focusNote}
## Status
Proposed

## Context
This Architecture Decision Record captures the structural layout of **${specNodes.length} components** connected by **${edges.length} channels** to satisfy scalability, maintainability, and latency requirements.
${boundarySection}
## Key Components & Trade-offs

| Component | Shape | Decision Rationale | Trade-off |
| :--- | :--- | :--- | :--- |
${specNodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | ${n.data?.shape || 'rectangle'} | Clear separation of concerns | Additional network hop & observability overhead |`).join('\n')}

## Consequences
- Enables independent scaling and deployment per service boundary.
- Requires unified correlation IDs, contract tests, and automated health checks across **${edges.length} integration edges**.
`
  }

  return `# ${systemTitle} Specification
${focusNote}
## 1. Executive Overview
This document specifies the technical architecture for the **${systemTitle}**. The system comprises **${specNodes.length} structural components**${frameNodes.length > 0 ? ` across **${frameNodes.length} logical boundaries**` : ''} interconnected via **${edges.length} communication channels**. It is designed for horizontal scalability, fault tolerance, low latency, and secure zero-trust operational boundaries.

## 2. System Components & Topology
The architecture consists of the following key nodes:

| Component | Shape / Role | Classification | Technology Stack Recommendations |
| :--- | :--- | :--- | :--- |
${specNodes.map((n) => `| **${n.data?.label || n.label || 'Component'}** | ${n.data?.shape || 'Service'} | ${n.data?.color || 'General'} | Modern cloud-native container / microservice |`).join('\n')}
${boundarySection}
### Component Responsibilities:
${specNodes.map((n) => `- **${n.data?.label || n.label || 'Component'}**: Responsible for core domain execution, isolated data validation, and bounded lifecycle management within the topology.`).join('\n')}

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

/** Extracts a title from the first Markdown H1 heading. */
export function extractSpecTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m)
  if (match) return match[1].trim()
  return 'System Architecture Specification'
}
