import rough from 'roughjs'
import type { Options, PathInfo } from 'roughjs/bin/core'
import type {
  BorderStyle,
  EdgeRoundness,
  FillStyle,
  NodeShape,
  RoughnessLevel,
} from '@/lib/canvas/types'

const generator = rough.generator()

/**
 * Deterministic 31-bit integer seed derived from node ID so Rough.js strokes
 * never shimmer or re-randomize across re-renders and collaborators.
 */
export function hashNodeSeed(id: string): number {
  let hash = 2166136261
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % 2147483647 || 1
}

export interface RoughShapeParams {
  shape: NodeShape
  width: number
  height: number
  fillColor: string
  strokeColor: string
  fillStyle?: FillStyle
  borderStyle?: BorderStyle
  strokeWidth?: number
  roughness?: RoughnessLevel
  roundness?: EdgeRoundness
  seed: number
}

function getStrokeLineDash(borderStyle: BorderStyle): number[] | undefined {
  if (borderStyle === 'dashed') return [8, 5]
  if (borderStyle === 'dotted') return [2, 5]
  return undefined
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  if (radius <= 0) {
    return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`
  }
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    'Z',
  ].join(' ')
}

/**
 * Generates deterministic Rough.js SVG path descriptors for any canvas shape.
 * Supports clean architectural vectors (`roughness = 0`) and Excalidraw-style
 * hand-drawn strokes (`roughness = 1 | 2`) with solid/hachure/cross-hatch fills.
 */
export function buildRoughShapePaths({
  shape,
  width,
  height,
  fillColor,
  strokeColor,
  fillStyle = 'solid',
  borderStyle = 'solid',
  strokeWidth = 2,
  roughness = 1,
  roundness = 'round',
  seed,
}: RoughShapeParams): PathInfo[] {
  const w = Math.max(24, Math.round(width))
  const h = Math.max(24, Math.round(height))
  const pad = Math.max(2, Math.ceil(strokeWidth))
  const innerW = Math.max(8, w - pad * 2)
  const innerH = Math.max(8, h - pad * 2)

  const resolvedFill = fillStyle === 'none' ? undefined : fillColor
  const resolvedStroke = borderStyle === 'none' ? 'transparent' : strokeColor
  const resolvedRoughness = roughness === 0 ? 0 : roughness === 1 ? 0.95 : 2.1

  const options: Options = {
    seed,
    roughness: resolvedRoughness,
    bowing: roughness === 0 ? 0 : roughness === 1 ? 0.85 : 1.5,
    stroke: resolvedStroke,
    strokeWidth,
    strokeLineDash: getStrokeLineDash(borderStyle),
    fill: resolvedFill,
    fillStyle: fillStyle === 'none' ? 'solid' : fillStyle,
    fillWeight: Math.max(1, strokeWidth * 0.6),
    hachureGap: fillStyle === 'cross-hatch' ? 7 : 6,
    hachureAngle: -41,
    disableMultiStroke: roughness === 0,
    disableMultiStrokeFill: roughness === 0,
    preserveVertices: roughness === 0,
  }

  if (shape === 'diamond') {
    const drawable = generator.polygon(
      [
        [w / 2, pad],
        [w - pad, h / 2],
        [w / 2, h - pad],
        [pad, h / 2],
      ],
      options
    )
    return generator.toPaths(drawable)
  }

  if (shape === 'hexagon') {
    const inset = Math.min(w * 0.22, 34)
    const drawable = generator.polygon(
      [
        [pad + inset, pad],
        [w - pad - inset, pad],
        [w - pad, h / 2],
        [w - pad - inset, h - pad],
        [pad + inset, h - pad],
        [pad, h / 2],
      ],
      options
    )
    return generator.toPaths(drawable)
  }

  if (shape === 'circle') {
    const drawable = generator.ellipse(w / 2, h / 2, innerW, innerH, options)
    return generator.toPaths(drawable)
  }

  if (shape === 'pill') {
    const radius = innerH / 2
    const path = roundedRectPath(pad, pad, innerW, innerH, radius)
    return generator.toPaths(generator.path(path, options))
  }

  if (shape === 'cylinder') {
    const ry = Math.max(6, Math.min(14, Math.round(innerH * 0.16)))
    const rx = innerW / 2
    const topCy = pad + ry
    const botCy = h - pad - ry
    const bodyPath = [
      `M ${pad} ${topCy}`,
      `L ${pad} ${botCy}`,
      `A ${rx} ${ry} 0 0 0 ${w - pad} ${botCy}`,
      `L ${w - pad} ${topCy}`,
      `A ${rx} ${ry} 0 0 0 ${pad} ${topCy}`,
      'Z',
    ].join(' ')
    const bodyPaths = generator.toPaths(generator.path(bodyPath, options))
    const topCap = generator.toPaths(
      generator.ellipse(w / 2, topCy, innerW, ry * 2, {
        ...options,
        seed: seed + 7,
        fill: fillStyle === 'solid' ? fillColor : undefined,
      })
    )
    return [...bodyPaths, ...topCap]
  }

  // Default rectangle / frame outline
  if (roundness === 'round' && shape !== 'frame') {
    const radius = Math.min(14, innerW * 0.15, innerH * 0.22)
    const path = roundedRectPath(pad, pad, innerW, innerH, radius)
    return generator.toPaths(generator.path(path, options))
  }

  return generator.toPaths(generator.rectangle(pad, pad, innerW, innerH, options))
}

/**
 * Converts raw pointer samples into a smooth quadratic-midpoint SVG path
 * (in local node coordinates) so Excalidraw-style freehand ink flows cleanly.
 */
export function buildSmoothFreehandPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  }
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`
  }

  const segments: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`]
  for (let i = 1; i < points.length - 1; i += 1) {
    const midX = (points[i].x + points[i + 1].x) / 2
    const midY = (points[i].y + points[i + 1].y) / 2
    segments.push(
      `Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`
    )
  }
  const last = points[points.length - 1]
  segments.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`)
  return segments.join(' ')
}

function perpendicularDistance(
  pt: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number }
): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(pt.x - start.x, pt.y - start.y)
  return Math.abs(dy * pt.x - dx * pt.y + end.x * start.y - end.y * start.x) / Math.sqrt(lenSq)
}

/**
 * Ramer-Douglas-Peucker simplification for freehand strokes so Liveblocks
 * storage stays compact without losing smooth ink curvature.
 */
export function simplifyFreehandPoints(
  points: { x: number; y: number }[],
  tolerance = 1.4
): { x: number; y: number }[] {
  if (points.length <= 2) return points

  let maxDist = 0
  let splitIdx = 0
  const first = points[0]
  const last = points[points.length - 1]

  for (let i = 1; i < points.length - 1; i += 1) {
    const d = perpendicularDistance(points[i], first, last)
    if (d > maxDist) {
      maxDist = d
      splitIdx = i
    }
  }

  if (maxDist > tolerance) {
    const left = simplifyFreehandPoints(points.slice(0, splitIdx + 1), tolerance)
    const right = simplifyFreehandPoints(points.slice(splitIdx), tolerance)
    return [...left.slice(0, -1), ...right]
  }

  return [first, last]
}
