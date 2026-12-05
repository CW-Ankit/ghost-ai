import type { CSSProperties } from 'react'
import { Node, Edge } from '@xyflow/react'

export const NODE_SHAPES = [
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
  'freehand',
] as const

export type NodeShape = (typeof NODE_SHAPES)[number]

export type NodeColor = {
  fill: string
  stroke: string
  text: string
}

export const NODE_COLORS: Record<string, NodeColor> = {
  default: { fill: '#171b22', stroke: '#4b5565', text: '#f0f2f6' },
  blue: { fill: '#10233D', stroke: '#52A8FF', text: '#8ec8ff' },
  purple: { fill: '#261735', stroke: '#BF7AF0', text: '#d8aff8' },
  orange: { fill: '#2f1c07', stroke: '#FF990A', text: '#ffba52' },
  red: { fill: '#35161a', stroke: '#FF6166', text: '#ff9498' },
  pink: { fill: '#331626', stroke: '#F75F8F', text: '#fa94b4' },
  green: { fill: '#0f2918', stroke: '#62C073', text: '#8fdba0' },
  teal: { fill: '#072726', stroke: '#00c8d4', text: '#5ce6ef' },
}

export type NodeColorKey = keyof typeof NODE_COLORS

export type FontSize = 'sm' | 'md' | 'lg'
export type TextAlign = 'left' | 'center' | 'right'
export type BorderStyle = 'solid' | 'dashed' | 'dotted' | 'none'
export type FillStyle = 'solid' | 'hachure' | 'cross-hatch' | 'none'
export type RoughnessLevel = 0 | 1 | 2
export type EdgeRoundness = 'sharp' | 'round'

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

export interface CanvasToolDefaults {
  color: NodeColorKey
  fillStyle: FillStyle
  borderStyle: BorderStyle
  strokeWidth: number
  roughness: RoughnessLevel
  roundness: EdgeRoundness
  fontSize: FontSize
  textAlign: TextAlign
  opacity: number
}

export const DEFAULT_TOOL_STYLE: CanvasToolDefaults = {
  color: 'default',
  fillStyle: 'solid',
  borderStyle: 'solid',
  strokeWidth: 2,
  roughness: 1,
  roundness: 'round',
  fontSize: 'md',
  textAlign: 'center',
  opacity: 100,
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
