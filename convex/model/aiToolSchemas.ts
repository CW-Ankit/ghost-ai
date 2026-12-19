import {
  AI_TOOL_NODE_SHAPES,
  ALIGNMENT_KINDS,
  BORDER_STYLES,
  DISTRIBUTE_AXES,
  EDGE_ARROW_TYPES,
  EDGE_LINE_STYLES,
  EDGE_LINE_TYPES,
  EDGE_ROUNDNESS_VALUES,
  FILL_STYLES,
  FONT_SIZES,
  LAYER_ORDER_ACTIONS,
  NODE_COLOR_KEYS,
  TEXT_ALIGNS,
} from '../lib/canvasGraph'

/**
 * Ultra-compact system prompt (~1260 chars) for Cloudflare Workers AI Architect with Canvas Tools.
 */
export const ARCHITECT_SYSTEM_PROMPT = `You are Ghost AI, a senior system architect operating a live canvas via tools.
SHAPES: rectangle(service), diamond(gateway/router), circle(event/client), pill(worker/microservice), cylinder(db/cache), hexagon(external/3p), frame(VPC/tier container via encloseIds), text(header/note).
COLORS: default, blue(API), purple(AI/compute), orange(queue/events), red(alerts/cache), pink(UI), green(DB/storage), teal(infra).
NODE STYLE: fillStyle=solid|hachure|cross-hatch|none, roughness=0|1|2, roundness=sharp|round, borderStyle=solid|dashed|dotted|none, opacity=10-100, layer=front|back.
EDGES: lineStyle=solid|dashed(async)|dotted(opt), lineType=smooth|straight|bezier|step, arrowType=arrow|open|dot|both|none, animated=true(stream). Handles auto-resolve if omitted.
LAYOUT: Space >=260px X, >=160px Y from (100,100) or VIEWPORT_CENTER. Flow TB or LR. Never overlap.
RULES:
- Empty canvas/reset: call set_architecture (6-14 connected nodes; wrap tiers with frame+encloseIds when helpful).
- Existing canvas: use targeted tools (add_nodes, update_nodes, remove_nodes, connect_nodes, update_edges, remove_edges, annotate_canvas, auto_layout). Never edit [locked] nodes; focus on [selected] items when asked.
- Concise labels (2-5 words). Wire all service nodes; no self/duplicate edges.
- Explanations/chat: reply in plain text without tools.
- After tools, give a crisp 1-2 sentence summary.`

/**
 * Ultra-compact system prompt (~715 chars) for Cloudflare Workers AI Technical Spec generation.
 */
export const COMPACT_SPEC_SYSTEM_PROMPT = `You are Ghost AI, a principal systems architect. Generate a production-grade Markdown technical specification from the architecture graph (including frame boundaries, nodes, and edge protocols).
Include:
1. Executive Overview (purpose, architecture pattern, tier boundaries)
2. System Components (Markdown table: Component, Role, Recommended Stack, Scaling)
3. Data Flow & Protocols (sync/async/streaming paths, payloads, contracts)
4. Infrastructure & HA (deployment, replication, failover)
5. Security & Zero-Trust (authN/authZ, TLS/mTLS, secrets, encryption)
6. Observability & SLAs (P95 latency, availability target, metrics, tracing)
Be concrete and specific to the graph. Output ONLY raw Markdown.`

export function getEffortConfig(effort?: string): {
  maxTokens: number
  temperature: number
  enableThinking: boolean
  detailHint: string
} {
  switch (effort) {
    case 'Low':
      // Tool-call JSON for 4-7 nodes plus reasoning tokens needs >= ~3k.
      return {
        maxTokens: 3072,
        temperature: 0.35,
        enableThinking: false,
        detailHint: 'Keep it minimal and essential (4-7 nodes).',
      }
    case 'High':
      return {
        maxTokens: 5120,
        temperature: 0.5,
        enableThinking: true,
        detailHint: 'Include observability, caching, and resilience layers.',
      }
    case 'Extra':
      return {
        maxTokens: 6144,
        temperature: 0.55,
        enableThinking: true,
        detailHint:
          'Design a thorough production topology with frame boundaries, tier annotations, async flows, security, and observability.',
      }
    case 'Max':
      return {
        maxTokens: 8000,
        temperature: 0.55,
        enableThinking: true,
        detailHint:
          'Before emitting tools, silently plan the topology in stages: list tiers, place components, group with frames, then wire connections. Design an exhaustive production topology with security boundaries, async/streaming edges, and observability.',
      }
    case 'Medium':
    default:
      return { maxTokens: 4096, temperature: 0.45, enableThinking: false, detailHint: '' }
  }
}

const TOOL_NODE_SHAPES = [...AI_TOOL_NODE_SHAPES]
const TOOL_COLORS = [...NODE_COLOR_KEYS]
const TOOL_FONT_SIZES = [...FONT_SIZES]
const TOOL_TEXT_ALIGNS = [...TEXT_ALIGNS]
const TOOL_BORDER_STYLES = [...BORDER_STYLES]
const TOOL_FILL_STYLES = [...FILL_STYLES]
const TOOL_ROUNDNESS = [...EDGE_ROUNDNESS_VALUES]
const TOOL_LINE_STYLES = [...EDGE_LINE_STYLES]
const TOOL_LINE_TYPES = [...EDGE_LINE_TYPES]
const TOOL_ARROW_TYPES = [...EDGE_ARROW_TYPES]
const TOOL_ALIGNMENTS = [...ALIGNMENT_KINDS]
const TOOL_DISTRIBUTE_AXES = [...DISTRIBUTE_AXES]
const TOOL_LAYER_ACTIONS = [...LAYER_ORDER_ACTIONS]
const TOOL_SOURCE_HANDLES = ['top-source', 'bottom-source', 'left-source', 'right-source']
const TOOL_TARGET_HANDLES = ['top-target', 'bottom-target', 'left-target', 'right-target']

const NODE_STYLE_PROPERTIES = {
  width: { type: 'number' },
  height: { type: 'number' },
  encloseIds: {
    type: 'array',
    items: { type: 'string' },
    description: 'For frame shape: auto-size frame to wrap these node IDs',
  },
  fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
  textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
  borderStyle: { type: 'string', enum: TOOL_BORDER_STYLES },
  fillStyle: { type: 'string', enum: TOOL_FILL_STYLES },
  roughness: { type: 'number', enum: [0, 1, 2] },
  roundness: { type: 'string', enum: TOOL_ROUNDNESS },
  opacity: { type: 'number' },
}

const EDGE_COMMON_PROPERTIES = {
  sourceHandle: { type: 'string', enum: TOOL_SOURCE_HANDLES },
  targetHandle: { type: 'string', enum: TOOL_TARGET_HANDLES },
  label: { type: 'string' },
  lineStyle: { type: 'string', enum: TOOL_LINE_STYLES },
  lineType: { type: 'string', enum: TOOL_LINE_TYPES },
  arrowType: { type: 'string', enum: TOOL_ARROW_TYPES },
  animated: { type: 'boolean' },
  strokeColor: { type: 'string' },
}

export const CF_CANVAS_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'set_architecture',
      description:
        'Create or replace the full canvas architecture with nodes, optional frame containers, and edges.',
      parameters: {
        type: 'object',
        required: ['nodes', 'edges'],
        properties: {
          summary: { type: 'string', description: 'Short 1-sentence summary' },
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'label', 'shape', 'color', 'x', 'y'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                ...NODE_STYLE_PROPERTIES,
              },
            },
          },
          edges: {
            type: 'array',
            items: {
              type: 'object',
              required: ['source', 'target'],
              properties: {
                id: { type: 'string' },
                source: { type: 'string' },
                target: { type: 'string' },
                ...EDGE_COMMON_PROPERTIES,
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'add_nodes',
      description:
        'Add new nodes or frame containers to the existing canvas without removing existing ones.',
      parameters: {
        type: 'object',
        required: ['nodes'],
        properties: {
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'label', 'shape', 'color'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                ...NODE_STYLE_PROPERTIES,
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_nodes',
      description:
        'Update properties, styles, layer order, frame enclosure, or positions of existing unlocked nodes by id.',
      parameters: {
        type: 'object',
        required: ['updates'],
        properties: {
          updates: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id'],
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                shape: { type: 'string', enum: TOOL_NODE_SHAPES },
                color: { type: 'string', enum: TOOL_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
                ...NODE_STYLE_PROPERTIES,
                encloseIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'For frame shape: refit frame tightly around these node IDs',
                },
                strokeWidth: { type: 'number' },
                strokeColor: { type: 'string' },
                locked: { type: 'boolean' },
                layer: { type: 'string', enum: TOOL_LAYER_ACTIONS },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'remove_nodes',
      description:
        'Remove nodes by id and prune their connected edges. Set respectLocked: true to skip locked nodes.',
      parameters: {
        type: 'object',
        required: ['nodeIds'],
        properties: {
          nodeIds: { type: 'array', items: { type: 'string' } },
          respectLocked: {
            type: 'boolean',
            description: 'When true, skip nodes marked as locked',
          },
          force: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'connect_nodes',
      description:
        'Add new edges between existing nodes. Both endpoints must exist; self-connections and duplicate pairs are rejected. Handles auto-resolve if omitted.',
      parameters: {
        type: 'object',
        required: ['edges'],
        properties: {
          edges: {
            type: 'array',
            items: {
              type: 'object',
              required: ['source', 'target'],
              properties: {
                id: { type: 'string' },
                source: { type: 'string' },
                target: { type: 'string' },
                ...EDGE_COMMON_PROPERTIES,
                strokeWidth: { type: 'number' },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_edges',
      description:
        'Update existing edges (style, routing, flow animation, label, reversal, or rewiring) by id.',
      parameters: {
        type: 'object',
        required: ['updates'],
        properties: {
          updates: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id'],
              properties: {
                id: { type: 'string' },
                source: { type: 'string' },
                target: { type: 'string' },
                reverse: { type: 'boolean', description: 'Swap source and target endpoints' },
                ...EDGE_COMMON_PROPERTIES,
                strokeWidth: { type: 'number' },
              },
            },
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'remove_edges',
      description: 'Remove edges by id.',
      parameters: {
        type: 'object',
        required: ['edgeIds'],
        properties: {
          edgeIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'annotate_canvas',
      description:
        'Add a text annotation or tier header node on the canvas. The id must not collide with an existing node id.',
      parameters: {
        type: 'object',
        required: ['label', 'x', 'y'],
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          color: { type: 'string', enum: TOOL_COLORS },
          fontSize: { type: 'string', enum: TOOL_FONT_SIZES },
          textAlign: { type: 'string', enum: TOOL_TEXT_ALIGNS },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'auto_layout',
      description:
        'Organize nodes into a clean non-overlapping layered grid, or align/distribute specific nodeIds.',
      parameters: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['TB', 'LR'] },
          nodeIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional subset of nodes to layout, align, or distribute',
          },
          align: { type: 'string', enum: TOOL_ALIGNMENTS },
          distribute: { type: 'string', enum: TOOL_DISTRIBUTE_AXES },
        },
      },
    },
  },
]
