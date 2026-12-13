import type { CSSProperties } from 'react'
import { Node, Edge } from '@xyflow/react'
import type {
  BorderStyle,
  EdgeArrowType,
  EdgeLineStyle,
  EdgeLineType,
  EdgeRoundness,
  FillStyle,
  FontSize,
  NodeColorKey,
  NodeShape,
  RoughnessLevel,
  TextAlign,
} from '@/convex/lib/canvasGraph'

export {
  NODE_SHAPES,
  NODE_COLORS,
  NODE_COLOR_KEYS,
  SETTINGS_ACCENT_COLORS,
  resolveSettingsColorKey,
  DEFAULT_TOOL_STYLE,
  FONT_SIZES,
  TEXT_ALIGNS,
  BORDER_STYLES,
  FILL_STYLES,
  EDGE_ROUNDNESS_VALUES,
  EDGE_LINE_STYLES,
  EDGE_LINE_TYPES,
  EDGE_ARROW_TYPES,
  ALIGNMENT_KINDS,
  DISTRIBUTE_AXES,
  LAYER_ORDER_ACTIONS,
} from '@/convex/lib/canvasGraph'

export type {
  NodeShape,
  NodeColor,
  NodeColorKey,
  FontSize,
  TextAlign,
  BorderStyle,
  FillStyle,
  RoughnessLevel,
  EdgeRoundness,
  CanvasToolDefaults,
  EdgeLineStyle,
  EdgeLineType,
  EdgeArrowType,
  AlignmentKind,
  DistributeAxis,
  LayerOrderAction,
} from '@/convex/lib/canvasGraph'

// Declared as a type alias (not an interface) so it satisfies the
// `Record<string, unknown>` constraint of @xyflow/react's Node generic.
export type CanvasNodeData = {
  label: string
  color: NodeColorKey
  shape: NodeShape
  // Extended Excalidraw & architectural properties (optional for backwards compatibility)
  fontSize?: FontSize
  textAlign?: TextAlign
  borderStyle?: BorderStyle
  fillStyle?: FillStyle
  roughness?: RoughnessLevel
  roundness?: EdgeRoundness
  seed?: number
  opacity?: number
  locked?: boolean
  // Freehand / stroke data
  pathData?: string
  strokeColor?: string
  strokeWidth?: number
  viewBoxWidth?: number
  viewBoxHeight?: number
  // Diff badges from AI generation
  diff?: 'added' | 'modified'
}

export type CanvasNode = Node<CanvasNodeData>
export type CanvasEdge = Edge

// Tool modes
export const CANVAS_TOOLS = [
  'select',
  'hand',
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
  'arrow',
  'freehand',
  'eraser',
] as const

export type CanvasTool = (typeof CANVAS_TOOLS)[number]

// Declared as a type alias (not an interface) so it satisfies the
// `Record<string, unknown>` constraint of @xyflow/react's Edge generic.
export type CanvasEdgeData = {
  label?: string
  lineStyle?: EdgeLineStyle
  lineType?: EdgeLineType
  arrowType?: EdgeArrowType
  strokeColor?: string
  strokeWidth?: number
  animated?: boolean
}

// Shape of a canvas snapshot as persisted to blob storage / templates and
// rehydrated into Liveblocks storage.
export interface SerializedCanvasNode {
  id: string
  type?: string
  position: { x: number; y: number }
  data?: Record<string, unknown>
  style?: CSSProperties
  zIndex?: number
  width?: number
  height?: number
}

export interface SerializedCanvasEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  markerEnd?: Edge['markerEnd']
  data?: Record<string, unknown>
}

export interface SerializedCanvas {
  nodes: SerializedCanvasNode[]
  edges: SerializedCanvasEdge[]
}
