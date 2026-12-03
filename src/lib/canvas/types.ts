import type { CSSProperties } from 'react'
import { Node, Edge } from '@xyflow/react'

export const NODE_SHAPES = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'text',
  'freehand',
] as const

export type NodeShape = (typeof NODE_SHAPES)[number]

export type NodeColor = {
  fill: string
  text: string
}

export const NODE_COLORS: Record<string, NodeColor> = {
  default: { fill: '#1F1F1F', text: '#EDEDED' },
  blue: { fill: '#10233D', text: '#52A8FF' },
  purple: { fill: '#2E1938', text: '#BF7AF0' },
  orange: { fill: '#331B00', text: '#FF990A' },
  red: { fill: '#3C1618', text: '#FF6166' },
  pink: { fill: '#3A1726', text: '#F75F8F' },
  green: { fill: '#0F2E18', text: '#62C073' },
  teal: { fill: '#062822', text: '#0AC7B4' },
}

export type NodeColorKey = keyof typeof NODE_COLORS

export type FontSize = 'sm' | 'md' | 'lg'
export type TextAlign = 'left' | 'center' | 'right'
export type BorderStyle = 'solid' | 'dashed' | 'dotted' | 'none'

// Declared as a type alias (not an interface) so it satisfies the
// `Record<string, unknown>` constraint of @xyflow/react's Node generic.
export type CanvasNodeData = {
  label: string
  color: NodeColorKey
  shape: NodeShape
  // Extended properties (all optional for backwards compatibility)
  fontSize?: FontSize
  textAlign?: TextAlign
  borderStyle?: BorderStyle
  opacity?: number
  locked?: boolean
  // Freehand path data
  pathData?: string
  strokeColor?: string
  strokeWidth?: number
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
  'text',
  'arrow',
  'freehand',
  'eraser',
] as const

export type CanvasTool = (typeof CANVAS_TOOLS)[number]

// Edge style options
export type EdgeLineStyle = 'solid' | 'dashed' | 'dotted'
export type EdgeLineType = 'smooth' | 'straight' | 'bezier' | 'step'
export type EdgeArrowType = 'arrow' | 'open' | 'dot' | 'none' | 'both'

// Declared as a type alias (not an interface) so it satisfies the
// `Record<string, unknown>` constraint of @xyflow/react's Edge generic.
export type CanvasEdgeData = {
  label?: string
  lineStyle?: EdgeLineStyle
  lineType?: EdgeLineType
  arrowType?: EdgeArrowType
  strokeColor?: string
}

// Shape of a canvas snapshot as persisted to blob storage / templates and
// rehydrated into Liveblocks storage.
export interface SerializedCanvasNode {
  id: string
  type?: string
  position: { x: number; y: number }
  data?: Record<string, unknown>
  style?: CSSProperties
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
