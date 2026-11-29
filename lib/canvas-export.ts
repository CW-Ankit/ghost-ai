/**
 * Canvas export utilities — PNG and SVG export via @xyflow/react helpers.
 */

export type ExportFormat = 'png' | 'svg'

function getReactFlowViewport(): HTMLElement | null {
  return document.querySelector('.react-flow__viewport') as HTMLElement | null
}

export async function exportCanvasToPng(filename = 'canvas.png'): Promise<void> {
  // Dynamically import html-to-image to avoid SSR issues
  const { toPng } = await import('html-to-image')
  const viewport = document.querySelector('.react-flow__renderer') as HTMLElement | null
  if (!viewport) {
    throw new Error('Canvas viewport not found')
  }

  const dataUrl = await toPng(viewport, {
    backgroundColor: 'var(--bg-base, #080809)',
    pixelRatio: 2,
    style: {
      // Ensure we capture the full canvas rendering
      transform: 'none',
    },
  })

  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  link.click()
}

export async function exportCanvasToSvg(filename = 'canvas.svg'): Promise<void> {
  const { toSvg } = await import('html-to-image')
  const viewport = document.querySelector('.react-flow__renderer') as HTMLElement | null
  if (!viewport) {
    throw new Error('Canvas viewport not found')
  }

  const dataUrl = await toSvg(viewport, {
    backgroundColor: 'var(--bg-base, #080809)',
    style: {
      transform: 'none',
    },
  })

  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  link.click()
}
