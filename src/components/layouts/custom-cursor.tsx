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
  | 'arrow'
  | 'text'
  | 'freehand'
  | 'eraser'
  | 'connect'
  | 'resize'

const HOTSPOTS: Record<CursorVariant, { x: number; y: number }> = {
  pointer: { x: 4.5, y: 3 },
  hand: { x: 14, y: 14 },
  grabbing: { x: 14, y: 14 },
  rectangle: { x: 11, y: 11 },
  diamond: { x: 11, y: 11 },
  circle: { x: 11, y: 11 },
  pill: { x: 11, y: 11 },
  cylinder: { x: 11, y: 11 },
  hexagon: { x: 11, y: 11 },
  arrow: { x: 11, y: 11 },
  text: { x: 14, y: 14 },
  freehand: { x: 4, y: 24 },
  eraser: { x: 6, y: 22 },
  connect: { x: 14, y: 14 },
  resize: { x: 14, y: 14 },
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
  const cls = resizeEl.className || ''
  if (typeof cls === 'string') {
    if (cls.includes('top-left') || cls.includes('bottom-right')) return 45
    if (cls.includes('top-right') || cls.includes('bottom-left')) return -45
    if (cls.includes('top') || cls.includes('bottom')) return 90
    if (cls.includes('left') || cls.includes('right')) return 0
  }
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

    // Responsive, silky physics: ultra-crisp tracking on the canvas so tool
    // tips & hotspots align 1:1 with drawing/handles; gentle springy glide on UI.
    const UI_POS_SMOOTH = reducedMotion ? 1 : 0.45
    const CANVAS_POS_SMOOTH = reducedMotion ? 1 : 0.92
    const ROT_SMOOTH = reducedMotion ? 1 : 0.16
    const SCALE_SMOOTH = reducedMotion ? 1 : 0.22
    const HOTSPOT_SMOOTH = reducedMotion ? 1 : 0.35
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
      hotspotX = lerp(hotspotX, targetHotspotX, HOTSPOT_SMOOTH)
      hotspotY = lerp(hotspotY, targetHotspotY, HOTSPOT_SMOOTH)

      velocityX *= VELOCITY_DECAY
      velocityY *= VELOCITY_DECAY

      const speed = Math.hypot(velocityX, velocityY)

      if (currentVariant === 'resize') {
        targetAngle = resizeAngle
      } else if (inCanvas || isClickable || reducedMotion) {
        // Keep tool cursors upright on the canvas for accurate alignment
        targetAngle = currentVariant === 'hand' && mouseDown ? -6 : 0
      } else {
        // Subtle directional lean outside canvas — never spins upside down
        const lean = Math.max(-14, Math.min(14, velocityX * 0.45))
        targetAngle = lean
      }

      if (mouseDown) {
        targetScale = clickScale
      } else if (currentVariant === 'connect') {
        targetScale = 1.08
      } else if (!inCanvas && speed >= fastThreshold && !reducedMotion) {
        targetScale = fastScale
      } else if (!inCanvas && isClickable) {
        targetScale = 1.06
      } else {
        targetScale = normalScale
      }

      currentAngle = lerp(currentAngle, targetAngle, ROT_SMOOTH)
      currentScale = lerp(currentScale, targetScale, SCALE_SMOOTH)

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
            width: 28px;
            height: 28px;
            pointer-events: none;
            user-select: none;
            opacity: 0;
            transform-origin: 4.5px 3px;
            will-change: transform, opacity;
            transition: opacity 0.12s ease-out;
            contain: layout style size;
            filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.45));
            --cc-fill: #ffffff;
            --cc-stroke: rgba(8, 8, 9, 0.72);
            --cc-accent: #00c8d4;
          }

          .custom-cursor svg {
            display: block;
            width: 100%;
            height: 100%;
            overflow: visible;
          }

          .custom-cursor .cc-layer {
            opacity: 0;
            transform: scale(0.78);
            transform-box: fill-box;
            transform-origin: center;
            transition: opacity 0.14s cubic-bezier(0.22, 1, 0.36, 1),
                        transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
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
          .custom-cursor[data-variant="arrow"] .cc-crosshair,
          .custom-cursor[data-variant="rectangle"] .cc-badge-rectangle,
          .custom-cursor[data-variant="diamond"] .cc-badge-diamond,
          .custom-cursor[data-variant="circle"] .cc-badge-circle,
          .custom-cursor[data-variant="pill"] .cc-badge-pill,
          .custom-cursor[data-variant="cylinder"] .cc-badge-cylinder,
          .custom-cursor[data-variant="hexagon"] .cc-badge-hexagon,
          .custom-cursor[data-variant="arrow"] .cc-badge-arrow {
            opacity: 1;
            transform: scale(1);
          }

          .custom-cursor .cc-shape {
            fill: var(--cc-fill);
            stroke: var(--cc-stroke);
            stroke-linecap: round;
            stroke-linejoin: round;
            transition: fill 0.16s ease-out, stroke 0.16s ease-out;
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
        <svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
          {/* 1. Default Ghost Pointer (Select) */}
          <g className="cc-layer cc-pointer">
            <g transform="translate(-3, -0.5) scale(0.105)">
              <path d={POINTER_PATH} className="cc-shape" strokeWidth={13} />
            </g>
          </g>

          {/* 2. Open Hand (Pan) */}
          <g className="cc-layer cc-hand">
            <path
              d="M11.5 13V7.2a1.3 1.3 0 0 1 2.6 0v4.3m0-4.3V5.8a1.3 1.3 0 0 1 2.6 0v5.7m0-4.2a1.3 1.3 0 0 1 2.6 0v5.2m0-2.5a1.25 1.25 0 0 1 2.5 0v5.3c0 3.6-2.5 6.4-6.1 6.4h-1.2c-2.6 0-4.3-1.2-5.7-3.4l-2-3.2a1.35 1.35 0 0 1 2.2-1.5l1.6 1.7V8.4a1.3 1.3 0 0 1 2.5 0"
              className="cc-shape"
              strokeWidth={1.6}
            />
          </g>

          {/* 3. Closed Grabbing Hand (Active Pan) */}
          <g className="cc-layer cc-grabbing">
            <path
              d="M8.5 13.5v-2.2a1.3 1.3 0 0 1 2.6 0v1m0-1.6a1.3 1.3 0 0 1 2.6 0v1.6m0-1.4a1.3 1.3 0 0 1 2.6 0v1.4m0-.8a1.25 1.25 0 0 1 2.5 0v4.2c0 3.4-2.3 5.8-5.7 5.8h-1.1c-2.4 0-4.1-1.3-5.1-3.3l-1.1-2.2a1.3 1.3 0 0 1 2.2-1.3l.6.7"
              className="cc-shape"
              strokeWidth={1.6}
            />
          </g>

          {/* 4. Precision Crosshair + Shape/Arrow Badges */}
          <g className="cc-layer cc-crosshair">
            {/* Crosshair bars in Ghost rounded style */}
            <rect x="10" y="2.5" width="2" height="5.5" rx="1" className="cc-shape" strokeWidth={1.1} />
            <rect x="10" y="14" width="2" height="5.5" rx="1" className="cc-shape" strokeWidth={1.1} />
            <rect x="2.5" y="10" width="5.5" height="2" rx="1" className="cc-shape" strokeWidth={1.1} />
            <rect x="14" y="10" width="5.5" height="2" rx="1" className="cc-shape" strokeWidth={1.1} />
            <circle cx="11" cy="11" r="1.4" fill="var(--cc-accent)" stroke="var(--cc-stroke)" strokeWidth={0.8} />

            {/* Miniature Shape Badges at bottom-right */}
            <g className="cc-layer cc-badge-rectangle">
              <rect
                x="16.5"
                y="16.5"
                width="9"
                height="7.5"
                rx="1.8"
                className="cc-shape"
                strokeWidth={1.3}
              />
            </g>
            <g className="cc-layer cc-badge-diamond">
              <polygon
                points="21,15.5 26,20.5 21,25.5 16,20.5"
                className="cc-shape"
                strokeWidth={1.3}
              />
            </g>
            <g className="cc-layer cc-badge-circle">
              <circle cx="21" cy="20.5" r="4.3" className="cc-shape" strokeWidth={1.3} />
            </g>
            <g className="cc-layer cc-badge-pill">
              <rect
                x="15.5"
                y="17.5"
                width="10.5"
                height="6"
                rx="3"
                className="cc-shape"
                strokeWidth={1.3}
              />
            </g>
            <g className="cc-layer cc-badge-cylinder">
              <path
                d="M17 18.2c0-1 1.8-1.7 4-1.7s4 .7 4 1.7v5.3c0 1-1.8 1.7-4 1.7s-4-.7-4-1.7v-5.3Z"
                className="cc-shape"
                strokeWidth={1.3}
              />
              <ellipse cx="21" cy="18.2" rx="4" ry="1.5" fill="var(--cc-accent)" stroke="var(--cc-stroke)" strokeWidth={1} />
            </g>
            <g className="cc-layer cc-badge-hexagon">
              <polygon
                points="18.2,16.5 23.8,16.5 26.2,20.5 23.8,24.5 18.2,24.5 15.8,20.5"
                className="cc-shape"
                strokeWidth={1.3}
              />
            </g>
            <g className="cc-layer cc-badge-arrow">
              <path
                d="M16.5 24.5 L24.5 16.5 M24.5 16.5 L19.5 16.5 M24.5 16.5 L24.5 21.5"
                fill="none"
                stroke="var(--cc-stroke)"
                strokeWidth={3.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 24.5 L24.5 16.5 M24.5 16.5 L19.5 16.5 M24.5 16.5 L24.5 21.5"
                fill="none"
                stroke="var(--cc-accent)"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* 5. Ghost Text I-Beam */}
          <g className="cc-layer cc-text">
            <path
              d="M9.5 5.5c1.5 0 3.2.5 4.5 1.8 1.3-1.3 3-1.8 4.5-1.8v2.2c-1.1 0-2.4.5-3.2 1.4v9.8c.8.9 2.1 1.4 3.2 1.4v2.2c-1.5 0-3.2-.5-4.5-1.8-1.3 1.3-3 1.8-4.5 1.8v-2.2c1.1 0 2.4-.5 3.2-1.4V9.1C11.9 8.2 10.6 7.7 9.5 7.7V5.5Z"
              className="cc-shape"
              strokeWidth={1.4}
            />
          </g>

          {/* 6. Ghost Freehand Pen / Stylus */}
          <g className="cc-layer cc-freehand">
            <path
              d="M4 24 L6.4 17.6 L19.8 4.2 a2.2 2.2 0 0 1 3.1 0 l.9 .9 a2.2 2.2 0 0 1 0 3.1 L10.4 21.6 Z"
              className="cc-shape"
              strokeWidth={1.6}
            />
            <path
              d="M17.2 6.8 L21.2 10.8"
              stroke="var(--cc-stroke)"
              strokeWidth={1.4}
              strokeLinecap="round"
            />
            <circle cx="4.5" cy="23.5" r="1.4" fill="var(--cc-accent)" stroke="var(--cc-stroke)" strokeWidth={0.9} />
          </g>

          {/* 7. Ghost Eraser */}
          <g className="cc-layer cc-eraser">
            <path
              d="M5.2 18.8 L15.5 7.2 a2.2 2.2 0 0 1 3.2-.1 l4.2 3.8 a2.2 2.2 0 0 1 .1 3.2 L12.7 23.6 a2 2 0 0 1-1.5.7 H7.4 a2 2 0 0 1-1.5-.7 l-.7-.7 a2.2 2.2 0 0 1 0-3.1 Z"
              className="cc-shape"
              strokeWidth={1.6}
            />
            <path
              d="M9.8 13.7 L17.1 20.3"
              stroke="var(--cc-accent)"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>

          {/* 8. Snap-Connect Reticle (Over Node Handles) */}
          <g className="cc-layer cc-connect">
            <circle
              cx="14"
              cy="14"
              r="7.5"
              fill="rgba(0, 200, 212, 0.16)"
              stroke="var(--cc-stroke)"
              strokeWidth={2.6}
            />
            <circle
              cx="14"
              cy="14"
              r="7.5"
              fill="none"
              stroke="var(--cc-accent)"
              strokeWidth={1.6}
            />
            <circle cx="14" cy="14" r="2.6" className="cc-shape" strokeWidth={1.2} />
          </g>

          {/* 9. Ghost Node Resize Cursor */}
          <g className="cc-layer cc-resize">
            <path
              d="M4.5 14 L9.5 9.5 V12.3 H18.5 V9.5 L23.5 14 L18.5 18.5 V15.7 H9.5 V18.5 Z"
              className="cc-shape"
              strokeWidth={1.4}
            />
          </g>
        </svg>
      </div>
    </>
  )
}

export default CustomCursor
