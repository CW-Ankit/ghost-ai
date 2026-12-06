'use client'

import React, { useEffect, useRef } from 'react'
import clsx from 'clsx'

const POINTER_PATH =
  'M82 32 C75 33 68 39 65 46 C64 48 64 52 64.5 58 L71 204 ' +
  'C71.5 214 77 221 86 223 C94 225 101 221 107 214 L132 180 ' +
  'C139 171 148 167 160 166 L211 166 C219 166 224 160 224 151 ' +
  'C224 144 221 138 214 132 L104 39 C97 34 89 31 82 32 Z'

const DEFAULT_CLICKABLE =
  'a, button:not(:disabled), input, textarea, select, option, summary, ' +
  '[role="button"]:not([aria-disabled="true"]), [onclick], ' +
  '[tabindex]:not([tabindex="-1"]):not([aria-disabled="true"]), ' +
  'label, [data-cursor-clickable]'

type CursorVariant =
  | 'pointer'
  | 'hand'
  | 'grabbing'
  | 'rectangle'
  | 'diamond'
  | 'circle'
  | 'pill'
  | 'cylinder'
  | 'hexagon'
  | 'frame'
  | 'arrow'
  | 'text'
  | 'freehand'
  | 'eraser'
  | 'connect'
  | 'resize'

const HOTSPOTS: Record<CursorVariant, { x: number; y: number }> = {
  pointer: { x: 4, y: 2.5 },
  hand: { x: 11, y: 11 },
  grabbing: { x: 11, y: 11 },
  rectangle: { x: 10, y: 10 },
  diamond: { x: 10, y: 10 },
  circle: { x: 10, y: 10 },
  pill: { x: 10, y: 10 },
  cylinder: { x: 10, y: 10 },
  hexagon: { x: 10, y: 10 },
  frame: { x: 10, y: 10 },
  arrow: { x: 10, y: 10 },
  text: { x: 11, y: 11 },
  freehand: { x: 2.5, y: 19.5 },
  eraser: { x: 5.5, y: 17.5 },
  connect: { x: 11, y: 11 },
  resize: { x: 11, y: 11 },
}

const VALID_CANVAS_TOOLS = new Set<string>([
  'select',
  'hand',
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'arrow',
  'text',
  'freehand',
  'eraser',
])

export interface CustomCursorProps {
  /** The CSS selector for container scope where cursor is active. Defaults to "body" */
  scope?: string
  /** CSS selector to identify clickable elements. Defaults to buttons, links, etc. */
  clickableSelector?: string
  /** Whether to hide the cursor near the top of the viewport */
  hideOnTop?: boolean
  /** Threshold in pixels from top of viewport to hide cursor if hideOnTop is true */
  topOffset?: number
  /** Speed threshold for applying fastScale outside the canvas */
  fastThreshold?: number
  /** Scale factor when moving quickly outside the canvas */
  fastScale?: number
  /** Scale factor when mouse button is pressed */
  clickScale?: number
  /** Normal resting scale */
  normalScale?: number
  /** Cursor fill color: "auto" for dynamic luminance contrast, or any valid CSS color string */
  color?: 'auto' | string
  /** Cursor stroke outline color: "auto" for adaptive contrast, or custom CSS color string */
  strokeColor?: 'auto' | string
  /** Whether to hide the native OS cursor when active on desktop fine pointer devices */
  hideNativeCursor?: boolean
  /** Whether to disable custom cursor on touch/coarse pointer devices */
  disabledOnTouch?: boolean
  /** Whether to respect prefers-reduced-motion media query */
  respectReducedMotion?: boolean
  /** Additional CSS class names */
  className?: string
  /** Custom z-index for the cursor element */
  zIndex?: number
}

const colorBrightnessCache = new Map<string, { brightness: number; isTransparent: boolean }>()
let offscreenCanvasCtx: CanvasRenderingContext2D | null = null

function getCSSColorBrightness(colorStr: string): {
  brightness: number
  isTransparent: boolean
} {
  if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') {
    return { brightness: 0, isTransparent: true }
  }

  const cached = colorBrightnessCache.get(colorStr)
  if (cached) return cached

  if (colorStr.startsWith('#')) {
    const hex = colorStr.slice(1)
    let r = 0
    let g = 0
    let b = 0
    let a = 1

    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16)
      g = parseInt(hex[1] + hex[1], 16)
      b = parseInt(hex[2] + hex[2], 16)
    } else if (hex.length === 6) {
      r = parseInt(hex.slice(0, 2), 16)
      g = parseInt(hex.slice(2, 4), 16)
      b = parseInt(hex.slice(4, 6), 16)
    } else if (hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16)
      g = parseInt(hex.slice(2, 4), 16)
      b = parseInt(hex.slice(4, 6), 16)
      a = parseInt(hex.slice(6, 8), 16) / 255
    }

    const brightness = r * 0.299 + g * 0.587 + b * 0.114
    const result = { brightness, isTransparent: a < 0.5 }
    colorBrightnessCache.set(colorStr, result)
    return result
  }

  const rgbMatch = colorStr.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\)/
  )

  if (rgbMatch) {
    const r = parseFloat(rgbMatch[1])
    const g = parseFloat(rgbMatch[2])
    const b = parseFloat(rgbMatch[3])
    const a = rgbMatch[4] !== undefined ? parseFloat(rgbMatch[4]) : 1
    const brightness = r * 0.299 + g * 0.587 + b * 0.114
    const result = { brightness, isTransparent: a < 0.5 }
    colorBrightnessCache.set(colorStr, result)
    return result
  }

  try {
    if (typeof document !== 'undefined') {
      if (!offscreenCanvasCtx) {
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        offscreenCanvasCtx = canvas.getContext('2d', { willReadFrequently: true })
      }
      if (offscreenCanvasCtx) {
        offscreenCanvasCtx.clearRect(0, 0, 1, 1)
        offscreenCanvasCtx.fillStyle = colorStr
        offscreenCanvasCtx.fillRect(0, 0, 1, 1)
        const data = offscreenCanvasCtx.getImageData(0, 0, 1, 1).data
        const a = data[3] / 255
        const brightness = data[0] * 0.299 + data[1] * 0.587 + data[2] * 0.114
        const result = { brightness, isTransparent: a < 0.5 }
        if (colorBrightnessCache.size > 250) {
          colorBrightnessCache.clear()
        }
        colorBrightnessCache.set(colorStr, result)
        return result
      }
    }
  } catch {
    // fallback
  }

  return { brightness: 0, isTransparent: true }
}

function findElementBackground(element: Element | null): { brightness: number } {
  let current: Element | null = element

  while (current && current !== document.documentElement) {
    let bg: string | null = null
    try {
      bg = window.getComputedStyle(current).backgroundColor
    } catch {
      bg = null
    }
    if (bg) {
      const parsed = getCSSColorBrightness(bg)
      if (!parsed.isTransparent) {
        return { brightness: parsed.brightness }
      }
    }
    current =
      current.parentElement || ((current.getRootNode?.() as ShadowRoot)?.host as Element) || null
  }

  try {
    const docBg = window.getComputedStyle(document.body).backgroundColor
    const parsed = getCSSColorBrightness(docBg)
    if (!parsed.isTransparent) {
      return { brightness: parsed.brightness }
    }
  } catch {
    // ignore
  }

  const isDark = document.documentElement.classList.contains('dark')
  return { brightness: isDark ? 20 : 240 }
}

function isTextInputElement(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName?.toLowerCase()
  if (tag === 'textarea' || tag === 'select' || (el as HTMLElement).isContentEditable) return true
  if (tag === 'input') {
    const type = (el as HTMLInputElement).type?.toLowerCase()
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file'].includes(type)
  }
  return false
}

function getResizeAngle(resizeEl: Element): number {
  const list = resizeEl.classList
  const hasTop = list.contains('top')
  const hasBottom = list.contains('bottom')
  const hasLeft = list.contains('left')
  const hasRight = list.contains('right')

  if ((hasTop && hasLeft) || (hasBottom && hasRight)) return 45
  if ((hasTop && hasRight) || (hasBottom && hasLeft)) return -45
  if (hasTop || hasBottom) return 90
  if (hasLeft || hasRight) return 0

  const cls = typeof resizeEl.className === 'string' ? resizeEl.className : ''
  if (cls.includes('top-left') || cls.includes('bottom-right')) return 45
  if (cls.includes('top-right') || cls.includes('bottom-left')) return -45
  return 45
}

function resolveCanvasCursorState(
  target: Element | null,
  mouseDown: boolean
): { variant: CursorVariant; inCanvas: boolean; resizeAngle: number } {
  if (!target || typeof target.closest !== 'function') {
    return { variant: 'pointer', inCanvas: false, resizeAngle: 0 }
  }

  // UI overlays on top of the canvas (toolbars, panels, popups) use standard pointer
  if (target.closest('[data-canvas-chrome="true"]')) {
    return { variant: 'pointer', inCanvas: false, resizeAngle: 0 }
  }

  const surface = target.closest('[data-canvas-surface="true"]')
  if (!surface) {
    return { variant: 'pointer', inCanvas: false, resizeAngle: 0 }
  }

  const rawTool = surface.getAttribute('data-canvas-tool') || 'select'
  const tool = VALID_CANVAS_TOOLS.has(rawTool) ? rawTool : 'select'

  // Resize handles take priority in select mode
  const resizeControl = target.closest('.react-flow__resize-control')
  if (resizeControl && tool === 'select') {
    return { variant: 'resize', inCanvas: true, resizeAngle: getResizeAngle(resizeControl) }
  }

  // Connection handles morph to a snap-connect reticle in select/arrow mode
  if (target.closest('.react-flow__handle') && (tool === 'select' || tool === 'arrow')) {
    return { variant: 'connect', inCanvas: true, resizeAngle: 0 }
  }

  if (tool === 'hand') {
    return { variant: mouseDown ? 'grabbing' : 'hand', inCanvas: true, resizeAngle: 0 }
  }

  if (tool === 'select') {
    return { variant: 'pointer', inCanvas: true, resizeAngle: 0 }
  }

  return { variant: tool as CursorVariant, inCanvas: true, resizeAngle: 0 }
}

export const CustomCursor: React.FC<CustomCursorProps> = ({
  scope = 'body',
  clickableSelector = DEFAULT_CLICKABLE,
  hideOnTop = false,
  topOffset = 32,
  fastThreshold = 14,
  fastScale = 0.86,
  clickScale = 0.84,
  normalScale = 1,
  color = 'auto',
  strokeColor = 'auto',
  hideNativeCursor = true,
  disabledOnTouch = true,
  respectReducedMotion = true,
  className = '',
  zIndex = 2147483647,
}) => {
  const cursorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const hasFinePointer = window.matchMedia('(pointer: fine)').matches
    if (disabledOnTouch && !hasFinePointer) return

    const cursor = cursorRef.current
    if (!cursor) return

    const reducedMotion =
      respectReducedMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (hideNativeCursor && hasFinePointer) {
      document.documentElement.classList.add('has-custom-cursor')
    }

    let mouseX = -100
    let mouseY = -100
    let currentX = -100
    let currentY = -100

    let velocityX = 0
    let velocityY = 0
    let lastMouseX = -100
    let lastMouseY = -100

    let currentAngle = 0
    let targetAngle = 0

    let currentScale = normalScale
    let targetScale = normalScale

    let hotspotX = HOTSPOTS.pointer.x
    let hotspotY = HOTSPOTS.pointer.y
    let targetHotspotX = HOTSPOTS.pointer.x
    let targetHotspotY = HOTSPOTS.pointer.y

    let initialized = false
    let mouseDown = false
    let isClickable = false
    let isVisible = false
    let inCanvas = false
    let currentVariant: CursorVariant = 'pointer'
    let resizeAngle = 0

    let rafId = 0
    let isAnimating = false

    let lastTargetElement: Element | null = null
    let lastClickableResult = false
    let lastResolvedFill = '#ffffff'
    let lastResolvedStroke = 'rgba(8, 8, 9, 0.72)'

    // True 1:1 zero-lag tracking inside the canvas so drawing, dragging, and
    // connecting handles stay pixel-exact; gentle springy glide on surrounding UI.
    const UI_POS_SMOOTH = reducedMotion ? 1 : 0.45
    const CANVAS_POS_SMOOTH = 1
    const ROT_SMOOTH = reducedMotion ? 1 : 0.16
    const SCALE_SMOOTH = reducedMotion ? 1 : 0.22
    const HOTSPOT_SMOOTH = reducedMotion ? 1 : 0.45
    const VELOCITY_SMOOTHING = 0.25
    const VELOCITY_DECAY = 0.84

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t

    const setVariant = (next: CursorVariant, nextResizeAngle = 0) => {
      if (currentVariant !== next) {
        currentVariant = next
        cursor.setAttribute('data-variant', next)
        const hs = HOTSPOTS[next]
        targetHotspotX = hs.x
        targetHotspotY = hs.y
        cursor.style.transformOrigin = `${hs.x}px ${hs.y}px`
      }
      resizeAngle = nextResizeAngle
    }

    const updateCursorColors = (targetEl: Element | null) => {
      if (color !== 'auto') {
        cursor.style.setProperty('--cc-fill', color)
        if (strokeColor !== 'auto') {
          cursor.style.setProperty('--cc-stroke', strokeColor)
        }
        return
      }

      if (targetEl && targetEl === lastTargetElement) return

      const bg = findElementBackground(targetEl)
      const newFill = bg.brightness < 145 ? '#ffffff' : '#121214'
      const newStroke =
        strokeColor !== 'auto'
          ? strokeColor
          : bg.brightness < 145
            ? 'rgba(8, 8, 9, 0.72)'
            : 'rgba(255, 255, 255, 0.78)'

      if (newFill !== lastResolvedFill) {
        lastResolvedFill = newFill
        cursor.style.setProperty('--cc-fill', newFill)
      }
      if (newStroke !== lastResolvedStroke) {
        lastResolvedStroke = newStroke
        cursor.style.setProperty('--cc-stroke', newStroke)
      }
    }

    const isInsideScope = (target: Element | null): boolean => {
      if (scope === 'body') return true
      if (!target || typeof target.closest !== 'function') return false
      return Boolean(target.closest(scope))
    }

    const checkClickable = (target: Element | null): boolean => {
      if (!target || typeof target.closest !== 'function') return false
      if (target === lastTargetElement) return lastClickableResult
      const result = Boolean(target.closest(clickableSelector))
      lastClickableResult = result
      return result
    }

    const animate = () => {
      const posSmooth = inCanvas ? CANVAS_POS_SMOOTH : UI_POS_SMOOTH
      currentX = lerp(currentX, mouseX, posSmooth)
      currentY = lerp(currentY, mouseY, posSmooth)
      hotspotX = inCanvas ? targetHotspotX : lerp(hotspotX, targetHotspotX, HOTSPOT_SMOOTH)
      hotspotY = inCanvas ? targetHotspotY : lerp(hotspotY, targetHotspotY, HOTSPOT_SMOOTH)

      velocityX *= VELOCITY_DECAY
      velocityY *= VELOCITY_DECAY

      const speed = Math.hypot(velocityX, velocityY)

      if (currentVariant === 'resize') {
        targetAngle = resizeAngle
      } else if (inCanvas || isClickable || reducedMotion) {
        // Keep tool cursors strictly upright on the canvas for pixel alignment
        targetAngle = 0
      } else {
        // Subtle directional lean outside canvas — never spins upside down
        const lean = Math.max(-12, Math.min(12, velocityX * 0.4))
        targetAngle = lean
      }

      if (inCanvas) {
        // Never shrink/shift precision tool hotspots while drawing or dragging on canvas
        targetScale = currentVariant === 'connect' ? 1.12 : normalScale
      } else if (mouseDown) {
        targetScale = clickScale
      } else if (speed >= fastThreshold && !reducedMotion) {
        targetScale = fastScale
      } else if (isClickable) {
        targetScale = 1.06
      } else {
        targetScale = normalScale
      }

      currentAngle = inCanvas ? targetAngle : lerp(currentAngle, targetAngle, ROT_SMOOTH)
      currentScale = inCanvas ? targetScale : lerp(currentScale, targetScale, SCALE_SMOOTH)

      cursor.style.transform = `translate3d(${(currentX - hotspotX).toFixed(2)}px, ${(currentY - hotspotY).toFixed(2)}px, 0) rotate(${currentAngle.toFixed(2)}deg) scale(${currentScale.toFixed(3)})`

      const distance = Math.hypot(mouseX - currentX, mouseY - currentY)
      const angleDiff = Math.abs(targetAngle - currentAngle)
      const scaleDiff = Math.abs(targetScale - currentScale)
      const hotspotDiff =
        Math.abs(targetHotspotX - hotspotX) + Math.abs(targetHotspotY - hotspotY)

      if (
        distance < 0.08 &&
        speed < 0.04 &&
        angleDiff < 0.08 &&
        scaleDiff < 0.004 &&
        hotspotDiff < 0.08
      ) {
        currentX = mouseX
        currentY = mouseY
        hotspotX = targetHotspotX
        hotspotY = targetHotspotY
        currentAngle = targetAngle
        currentScale = targetScale
        cursor.style.transform = `translate3d(${currentX - hotspotX}px, ${currentY - hotspotY}px, 0) rotate(${currentAngle}deg) scale(${currentScale})`
        isAnimating = false
        return
      }

      rafId = requestAnimationFrame(animate)
    }

    const wakeAnimation = () => {
      if (!isAnimating) {
        isAnimating = true
        rafId = requestAnimationFrame(animate)
      }
    }

    const syncStateFromTarget = (target: Element | null, clientX: number, clientY: number) => {
      const insideScope = isInsideScope(target)
      const isOverInput = isTextInputElement(target)
      const hasIgnoreAttr = Boolean(
        target && typeof target.closest === 'function' && target.closest('[data-cursor-ignore]')
      )
      const isOverTop = hideOnTop && clientY < topOffset

      const shouldBeVisible = insideScope && !isOverInput && !hasIgnoreAttr && !isOverTop

      if (shouldBeVisible !== isVisible) {
        isVisible = shouldBeVisible
        cursor.style.opacity = isVisible ? '1' : '0'
      }

      if (!shouldBeVisible) {
        lastTargetElement = target
        return false
      }

      const canvasState = resolveCanvasCursorState(target, mouseDown)
      inCanvas = canvasState.inCanvas
      cursor.setAttribute('data-in-canvas', inCanvas ? 'true' : 'false')
      setVariant(canvasState.variant, canvasState.resizeAngle)

      updateCursorColors(target)
      isClickable = !inCanvas && checkClickable(target)
      lastTargetElement = target
      return true
    }

    const onMouseMove = (event: MouseEvent) => {
      const rawTarget = event.target
      const target =
        rawTarget instanceof Element
          ? rawTarget
          : rawTarget instanceof Node
            ? rawTarget.parentElement
            : null

      mouseX = event.clientX
      mouseY = event.clientY

      if (!syncStateFromTarget(target, mouseX, mouseY)) return

      if (!initialized) {
        currentX = mouseX
        currentY = mouseY
        lastMouseX = mouseX
        lastMouseY = mouseY
        hotspotX = targetHotspotX
        hotspotY = targetHotspotY
        initialized = true
      }

      const dx = mouseX - lastMouseX
      const dy = mouseY - lastMouseY
      velocityX = velocityX * (1 - VELOCITY_SMOOTHING) + dx * VELOCITY_SMOOTHING
      velocityY = velocityY * (1 - VELOCITY_SMOOTHING) + dy * VELOCITY_SMOOTHING
      lastMouseX = mouseX
      lastMouseY = mouseY

      wakeAnimation()
    }

    const onMouseDown = (event: MouseEvent) => {
      mouseDown = true
      const rawTarget = event.target
      const target =
        rawTarget instanceof Element
          ? rawTarget
          : rawTarget instanceof Node
            ? rawTarget.parentElement
            : lastTargetElement
      syncStateFromTarget(target, event.clientX, event.clientY)
      wakeAnimation()
    }

    const onMouseUp = (event: MouseEvent) => {
      mouseDown = false
      const rawTarget = event.target
      const target =
        rawTarget instanceof Element
          ? rawTarget
          : rawTarget instanceof Node
            ? rawTarget.parentElement
            : lastTargetElement
      syncStateFromTarget(target, event.clientX, event.clientY)
      wakeAnimation()
    }

    const onMouseLeave = () => {
      isVisible = false
      mouseDown = false
      cursor.style.opacity = '0'
      velocityX = 0
      velocityY = 0
      targetScale = normalScale
      currentScale = normalScale
    }

    const onMouseEnter = (event: MouseEvent) => {
      mouseX = event.clientX
      mouseY = event.clientY
      onMouseMove(event)
    }

    const onWindowBlur = () => {
      isVisible = false
      mouseDown = false
      cursor.style.opacity = '0'
    }

    // Re-sync tool variant immediately when keyboard hotkeys change data-canvas-tool
    const onKeyUp = () => {
      if (mouseX >= 0 && mouseY >= 0) {
        const el = document.elementFromPoint(mouseX, mouseY)
        if (el) {
          syncStateFromTarget(el, mouseX, mouseY)
          wakeAnimation()
        }
      }
    }

    document.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('mousedown', onMouseDown, { passive: true })
    document.addEventListener('mouseup', onMouseUp, { passive: true })
    document.addEventListener('mouseleave', onMouseLeave, { passive: true })
    document.addEventListener('mouseenter', onMouseEnter, { passive: true })
    window.addEventListener('keyup', onKeyUp, { passive: true })
    window.addEventListener('blur', onWindowBlur, { passive: true })

    cursor.setAttribute('data-variant', 'pointer')
    cursor.style.setProperty('--cc-fill', '#ffffff')
    cursor.style.setProperty('--cc-stroke', 'rgba(8, 8, 9, 0.72)')

    return () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('mouseup', onMouseUp)
      document.removeEventListener('mouseleave', onMouseLeave)
      document.removeEventListener('mouseenter', onMouseEnter)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onWindowBlur)

      if (hideNativeCursor) {
        document.documentElement.classList.remove('has-custom-cursor')
      }

      cancelAnimationFrame(rafId)
    }
  }, [
    scope,
    clickableSelector,
    hideOnTop,
    topOffset,
    fastThreshold,
    fastScale,
    clickScale,
    normalScale,
    color,
    strokeColor,
    hideNativeCursor,
    disabledOnTouch,
    respectReducedMotion,
  ])

  return (
    <>
      <style>
        {`
          .custom-cursor {
            position: fixed;
            top: 0;
            left: 0;
            width: 22px;
            height: 22px;
            pointer-events: none;
            user-select: none;
            opacity: 0;
            transform-origin: 4px 2.5px;
            will-change: transform, opacity;
            transition: opacity 0.1s ease-out;
            contain: layout style size;
            filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
            --cc-fill: #ffffff;
            --cc-stroke: rgba(8, 10, 15, 0.85);
            --cc-accent: #00c8d4;
          }

          .custom-cursor[data-in-canvas="true"] {
            filter: none;
          }

          .custom-cursor svg {
            display: block;
            width: 100%;
            height: 100%;
            overflow: visible;
          }

          .custom-cursor .cc-layer {
            opacity: 0;
            transform: scale(0.86);
            transform-box: fill-box;
            transform-origin: center;
            transition: opacity 0.09s ease-out, transform 0.1s ease-out;
          }

          .custom-cursor[data-in-canvas="true"] .cc-layer {
            transition: opacity 0.05s linear, transform 0.05s linear;
          }

          .custom-cursor[data-variant="pointer"] .cc-pointer,
          .custom-cursor[data-variant="hand"] .cc-hand,
          .custom-cursor[data-variant="grabbing"] .cc-grabbing,
          .custom-cursor[data-variant="text"] .cc-text,
          .custom-cursor[data-variant="freehand"] .cc-freehand,
          .custom-cursor[data-variant="eraser"] .cc-eraser,
          .custom-cursor[data-variant="connect"] .cc-connect,
          .custom-cursor[data-variant="resize"] .cc-resize,
          .custom-cursor[data-variant="rectangle"] .cc-crosshair,
          .custom-cursor[data-variant="diamond"] .cc-crosshair,
          .custom-cursor[data-variant="circle"] .cc-crosshair,
          .custom-cursor[data-variant="pill"] .cc-crosshair,
          .custom-cursor[data-variant="cylinder"] .cc-crosshair,
          .custom-cursor[data-variant="hexagon"] .cc-crosshair,
          .custom-cursor[data-variant="frame"] .cc-crosshair,
          .custom-cursor[data-variant="arrow"] .cc-crosshair,
          .custom-cursor[data-variant="rectangle"] .cc-badge-rectangle,
          .custom-cursor[data-variant="diamond"] .cc-badge-diamond,
          .custom-cursor[data-variant="circle"] .cc-badge-circle,
          .custom-cursor[data-variant="pill"] .cc-badge-pill,
          .custom-cursor[data-variant="cylinder"] .cc-badge-cylinder,
          .custom-cursor[data-variant="hexagon"] .cc-badge-hexagon,
          .custom-cursor[data-variant="frame"] .cc-badge-frame,
          .custom-cursor[data-variant="arrow"] .cc-badge-arrow {
            opacity: 1;
            transform: scale(1);
          }

          .custom-cursor .cc-shape {
            fill: var(--cc-fill);
            stroke: var(--cc-stroke);
            stroke-linecap: round;
            stroke-linejoin: round;
            transition: fill 0.12s ease-out, stroke 0.12s ease-out;
          }

          @media (pointer: fine) {
            html.has-custom-cursor,
            html.has-custom-cursor *:not(input):not(textarea):not(select):not([contenteditable="true"]):not([data-cursor-native]) {
              cursor: none !important;
            }

            html.has-custom-cursor input:not([type="button"]):not([type="submit"]):not([type="reset"]),
            html.has-custom-cursor textarea,
            html.has-custom-cursor [contenteditable="true"],
            html.has-custom-cursor [data-cursor-native] {
              cursor: auto !important;
            }
          }
        `}
      </style>

      <div
        ref={cursorRef}
        aria-hidden="true"
        data-variant="pointer"
        className={clsx('custom-cursor', className)}
        style={{ zIndex }}
      >
        <svg viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">
          {/* 1. Sleek 20px Ghost Pointer (Select / UI) */}
          <g className="cc-layer cc-pointer">
            <g transform="translate(-2.2, -0.4) scale(0.088)">
              <path d={POINTER_PATH} className="cc-shape" strokeWidth={13.5} />
            </g>
          </g>

          {/* 2. Excalidraw Open Hand (Pan) */}
          <g className="cc-layer cc-hand">
            <path
              d="M9 10.5V5.8a1 1 0 0 1 2 0v3.5m0-3.5V4.6a1 1 0 0 1 2 0v4.7m0-3.4a1 1 0 0 1 2 0v4.2m0-2a1 1 0 0 1 2 0v4.3c0 2.9-2 5.1-4.8 5.1h-.9c-2.1 0-3.4-1-4.6-2.7l-1.5-2.5a1.05 1.05 0 0 1 1.7-1.2l1.2 1.3V6.8a1 1 0 0 1 2 0"
              className="cc-shape"
              strokeWidth={1.35}
            />
          </g>

          {/* 3. Excalidraw Grabbing Hand (Active Pan) */}
          <g className="cc-layer cc-grabbing">
            <path
              d="M7 10.8V9a1 1 0 0 1 2 0v.8m0-1.3a1 1 0 0 1 2 0v1.3m0-1.1a1 1 0 0 1 2 0v1.1m0-.6a1 1 0 0 1 2 0v3.3c0 2.7-1.8 4.6-4.5 4.6h-.9c-1.9 0-3.2-1-4-2.6l-.9-1.8a1 1 0 0 1 1.7-1l.5.5"
              className="cc-shape"
              strokeWidth={1.35}
            />
          </g>

          {/* 4. Razor-crisp Excalidraw Precision Crosshair + Minimal Corner Glyph */}
          <g className="cc-layer cc-crosshair">
            {/* Dark halo for universal contrast */}
            <path
              d="M10 2.5 V7.2 M10 12.8 V17.5 M2.5 10 H7.2 M12.8 10 H17.5"
              fill="none"
              stroke="rgba(8, 10, 15, 0.85)"
              strokeWidth={2.6}
              strokeLinecap="round"
            />
            {/* Hairline crisp white crosshair */}
            <path
              d="M10 2.5 V7.2 M10 12.8 V17.5 M2.5 10 H7.2 M12.8 10 H17.5"
              fill="none"
              stroke="#ffffff"
              strokeWidth={1.25}
              strokeLinecap="round"
            />
            <circle cx="10" cy="10" r="1.2" fill="var(--cc-accent)" />

            {/* Subtle 6px corner badge */}
            <g className="cc-layer cc-badge-rectangle">
              <rect x="14.5" y="14.5" width="6" height="5" rx="1" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.2} />
              <rect x="14.5" y="14.5" width="6" height="5" rx="1" fill="none" stroke="#ffffff" strokeWidth={1.15} />
            </g>
            <g className="cc-layer cc-badge-diamond">
              <polygon points="17.5,14 21,17.5 17.5,21 14,17.5" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.2} />
              <polygon points="17.5,14 21,17.5 17.5,21 14,17.5" fill="none" stroke="#ffffff" strokeWidth={1.15} />
            </g>
            <g className="cc-layer cc-badge-circle">
              <circle cx="17.5" cy="17.5" r="3" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.2} />
              <circle cx="17.5" cy="17.5" r="3" fill="none" stroke="#ffffff" strokeWidth={1.15} />
            </g>
            <g className="cc-layer cc-badge-pill">
              <rect x="13.5" y="15.2" width="7.5" height="4.2" rx="2.1" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.2} />
              <rect x="13.5" y="15.2" width="7.5" height="4.2" rx="2.1" fill="none" stroke="#ffffff" strokeWidth={1.15} />
            </g>
            <g className="cc-layer cc-badge-cylinder">
              <ellipse cx="17.5" cy="15.5" rx="2.8" ry="1.1" fill="none" stroke="#ffffff" strokeWidth={1.1} />
              <path d="M14.7 15.5v3.5c0 .6 1.3 1.1 2.8 1.1s2.8-.5 2.8-1.1v-3.5" fill="none" stroke="#ffffff" strokeWidth={1.1} />
            </g>
            <g className="cc-layer cc-badge-hexagon">
              <polygon points="15.8,14.5 19.2,14.5 21,17.5 19.2,20.5 15.8,20.5 14,17.5" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.2} />
              <polygon points="15.8,14.5 19.2,14.5 21,17.5 19.2,20.5 15.8,20.5 14,17.5" fill="none" stroke="#ffffff" strokeWidth={1.15} />
            </g>
            <g className="cc-layer cc-badge-frame">
              <path d="M15.5 13.5 V20.5 M19.5 13.5 V20.5 M13.5 15.5 H21.5 M13.5 19.5 H21.5" fill="none" stroke="var(--cc-accent)" strokeWidth={1.25} strokeLinecap="round" />
            </g>
            <g className="cc-layer cc-badge-arrow">
              <path d="M14 20.5 L20.2 14.3 M20.2 14.3 H16.2 M20.2 14.3 V18.3" fill="none" stroke="rgba(8,10,15,0.85)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14 20.5 L20.2 14.3 M20.2 14.3 H16.2 M20.2 14.3 V18.3" fill="none" stroke="var(--cc-accent)" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>

          {/* 5. Slender Excalidraw Text I-Beam */}
          <g className="cc-layer cc-text">
            <path
              d="M8.5 4.5 H13.5 M11 4.5 V17.5 M8.5 17.5 H13.5 M9.5 11 H12.5"
              fill="none"
              stroke="rgba(8, 10, 15, 0.85)"
              strokeWidth={2.8}
              strokeLinecap="round"
            />
            <path
              d="M8.5 4.5 H13.5 M11 4.5 V17.5 M8.5 17.5 H13.5 M9.5 11 H12.5"
              fill="none"
              stroke="#ffffff"
              strokeWidth={1.3}
              strokeLinecap="round"
            />
          </g>

          {/* 6. Fine-Tip Drafting Pen */}
          <g className="cc-layer cc-freehand">
            <path
              d="M2.5 19.5 L4.8 13.6 L15.4 3 a1.6 1.6 0 0 1 2.3 0 l.8 .8 a1.6 1.6 0 0 1 0 2.3 L7.9 16.7 Z"
              className="cc-shape"
              strokeWidth={1.3}
            />
            <circle cx="2.5" cy="19.5" r="1.2" fill="var(--cc-accent)" />
          </g>

          {/* 7. Crisp Excalidraw Hollow Eraser */}
          <g className="cc-layer cc-eraser">
            <path
              d="M4.2 14.5 L12.2 6.2 a1.6 1.6 0 0 1 2.3 0 l3.3 3.2 a1.6 1.6 0 0 1 0 2.3 L10.2 19 a1.4 1.4 0 0 1-1 .4 H6 a1.4 1.4 0 0 1-1-.4 l-.8-.8 a1.6 1.6 0 0 1 0-2.3 Z"
              fill="rgba(13, 17, 23, 0.78)"
              stroke="#ffffff"
              strokeWidth={1.35}
              strokeLinejoin="round"
            />
            <path d="M8.2 10.6 L13.8 16.1" stroke="var(--cc-accent)" strokeWidth={1.35} />
          </g>

          {/* 8. Snap-Connect Magnetic Reticle */}
          <g className="cc-layer cc-connect">
            <circle cx="11" cy="11" r="5.5" fill="rgba(0, 200, 212, 0.16)" stroke="var(--cc-accent)" strokeWidth={1.5} />
            <circle cx="11" cy="11" r="2" fill="#ffffff" />
          </g>

          {/* 9. Crisp Bidirectional Node Resize */}
          <g className="cc-layer cc-resize">
            <path
              d="M3.5 11 L7.5 7.5 V9.7 H14.5 V7.5 L18.5 11 L14.5 14.5 V12.3 H7.5 V14.5 Z"
              className="cc-shape"
              strokeWidth={1.15}
            />
          </g>
        </svg>
      </div>
    </>
  )
}

export default CustomCursor
