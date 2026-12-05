import { getNodesBounds, getViewportForBounds } from '@xyflow/react'
import { getStoredSettings } from '@/hooks/use-app-settings'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import { getNodeDimensions } from './canvas-actions'

export type ExportFormat = 'png' | 'svg' | 'json'

export interface CanvasExportOptions {
  nodes?: CanvasNode[]
  scale?: 1 | 2 | 3
  background?: 'dark' | 'transparent'
  includeWatermark?: boolean
}

function resolveBackgroundHex(background: 'dark' | 'transparent'): string | undefined {
  if (background === 'transparent') return undefined
  if (typeof window !== 'undefined') {
    const surface = document.querySelector('[data-canvas-surface="true"]')
    if (surface) {
      const bg = window.getComputedStyle(surface).backgroundColor
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        return bg
      }
    }
  }
  return '#080809'
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

async function prepareViewportForExport(explicitNodes?: CanvasNode[]): Promise<{
  element: HTMLElement
  width: number
  height: number
  transform: string
  cleanup: () => void
}> {
  let collectedNodes: CanvasNode[] = explicitNodes ?? []
  window.dispatchEvent(
    new CustomEvent('ghost:export-prepare', {
      detail: {
        setNodes: (nds: CanvasNode[]) => {
          if (collectedNodes.length === 0) collectedNodes = nds
        },
      },
    })
  )

  // Allow two frames for React Flow to mount any culled offscreen nodes
  await nextAnimationFrame()
  await nextAnimationFrame()

  const viewport = document.querySelector('.react-flow__viewport') as HTMLElement | null
  if (!viewport) {
    window.dispatchEvent(new CustomEvent('ghost:export-done'))
    throw new Error('Canvas viewport not found')
  }

  const normalizedNodes = collectedNodes.map((n) => {
    const dim = getNodeDimensions(n)
    return {
      ...n,
      measured: n.measured?.width && n.measured?.height ? n.measured : dim,
    }
  })

  if (normalizedNodes.length === 0) {
    const renderer = document.querySelector('.react-flow__renderer') as HTMLElement | null
    const rect = renderer?.getBoundingClientRect()
    return {
      element: viewport,
      width: Math.max(800, Math.round(rect?.width || 1200)),
      height: Math.max(600, Math.round(rect?.height || 800)),
      transform: 'translate(0px, 0px) scale(1)',
      cleanup: () => window.dispatchEvent(new CustomEvent('ghost:export-done')),
    }
  }

  const bounds = getNodesBounds(normalizedNodes)
  const paddingPx = 80
  const width = Math.max(640, Math.ceil(bounds.width + paddingPx * 2))
  const height = Math.max(420, Math.ceil(bounds.height + paddingPx * 2))
  const fitViewport = getViewportForBounds(bounds, width, height, 0.25, 2, 0.08)

  return {
    element: viewport,
    width,
    height,
    transform: `translate(${fitViewport.x}px, ${fitViewport.y}px) scale(${fitViewport.zoom})`,
    cleanup: () => window.dispatchEvent(new CustomEvent('ghost:export-done')),
  }
}

async function applyPngWatermark(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(dataUrl)
        return
      }
      ctx.drawImage(img, 0, 0)
      const label = 'Ghost AI'
      const fontSize = Math.max(12, Math.round(img.width * 0.012))
      ctx.font = `600 ${fontSize}px sans-serif`
      ctx.fillStyle = 'rgba(240, 240, 244, 0.42)'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'bottom'
      ctx.fillText(label, img.width - 20, img.height - 16)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

function triggerDownload(href: string, filename: string): void {
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
}

export async function renderCanvasToPngDataUrl(options: CanvasExportOptions = {}): Promise<string> {
  const stored = getStoredSettings()
  const scale = options.scale ?? stored.exportScale
  const background = options.background ?? stored.exportBackground
  const includeWatermark = options.includeWatermark ?? stored.exportIncludeWatermark

  const { toPng } = await import('html-to-image')
  const target = await prepareViewportForExport(options.nodes)

  try {
    const rawUrl = await toPng(target.element, {
      backgroundColor: resolveBackgroundHex(background),
      pixelRatio: scale,
      width: target.width,
      height: target.height,
      style: {
        width: `${target.width}px`,
        height: `${target.height}px`,
        transform: target.transform,
      },
    })
    return includeWatermark ? await applyPngWatermark(rawUrl) : rawUrl
  } finally {
    target.cleanup()
  }
}

export async function exportCanvasToPng(
  filename = 'canvas.png',
  options: CanvasExportOptions = {}
): Promise<void> {
  const dataUrl = await renderCanvasToPngDataUrl(options)
  triggerDownload(dataUrl, filename)
}

export async function copyCanvasPngToClipboard(options: CanvasExportOptions = {}): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard image copy is not supported in this browser')
  }
  const dataUrl = await renderCanvasToPngDataUrl(options)
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}

export async function exportCanvasToSvg(
  filename = 'canvas.svg',
  options: CanvasExportOptions = {}
): Promise<void> {
  const stored = getStoredSettings()
  const background = options.background ?? stored.exportBackground
  const includeWatermark = options.includeWatermark ?? stored.exportIncludeWatermark

  const { toSvg } = await import('html-to-image')
  const target = await prepareViewportForExport(options.nodes)

  try {
    let svgDataUrl = await toSvg(target.element, {
      backgroundColor: resolveBackgroundHex(background),
      width: target.width,
      height: target.height,
      style: {
        width: `${target.width}px`,
        height: `${target.height}px`,
        transform: target.transform,
      },
    })

    if (includeWatermark && svgDataUrl.startsWith('data:image/svg+xml')) {
      const commaIdx = svgDataUrl.indexOf(',')
      if (commaIdx !== -1) {
        const decoded = decodeURIComponent(svgDataUrl.slice(commaIdx + 1))
        const stamped = decoded.replace(
          /<\/svg>\s*$/i,
          `<text x="${target.width - 20}" y="${target.height - 16}" text-anchor="end" fill="rgba(240,240,244,0.42)" font-family="sans-serif" font-size="13" font-weight="600">Ghost AI</text></svg>`
        )
        svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(stamped)}`
      }
    }

    triggerDownload(svgDataUrl, filename)
  } finally {
    target.cleanup()
  }
}

export function exportCanvasToJson(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  filename = 'canvas.json'
): void {
  const payload = {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type || 'canvasNode',
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      ...(n.width ? { width: n.width } : {}),
      ...(n.height ? { height: n.height } : {}),
      ...(typeof n.zIndex === 'number' ? { zIndex: n.zIndex } : {}),
      ...(n.style ? { style: n.style } : {}),
      data: n.data,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      type: e.type || 'canvasEdge',
      ...(e.markerEnd ? { markerEnd: e.markerEnd } : {}),
      data: e.data ?? {},
    })),
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  triggerDownload(url, filename)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
