'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

type CSSVars = React.CSSProperties & { [key: `--${string}`]: string | number }

export interface GhostHeroMascotProps {
  /** Display width & height in pixels (default: 560). */
  size?: number
  /** Monochrome zinc palette preset matching src/components/illustrations/. */
  theme?: 'dark' | 'light'
  /** Pause all SVG animations and pointer tracking. */
  paused?: boolean
  /** Enable smooth cursor-tracking eyes & click hop reaction (default: true). */
  interactive?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--ghm-body': '#27272a',
    '--ghm-shade': '#18181b',
    '--ghm-rim': 'rgba(255, 255, 255, 0.14)',
    '--ghm-stroke': '#fafafa',
    '--ghm-eye': '#fafafa',
    '--ghm-ring': 'rgba(250, 250, 250, 0.32)',
    '--ghm-halo': 'rgba(250, 250, 250, 0.06)',
  },
  light: {
    '--ghm-body': '#ffffff',
    '--ghm-shade': '#f4f4f5',
    '--ghm-rim': 'rgba(24, 24, 27, 0.08)',
    '--ghm-stroke': '#18181b',
    '--ghm-eye': '#18181b',
    '--ghm-ring': 'rgba(24, 24, 27, 0.25)',
    '--ghm-halo': 'rgba(24, 24, 27, 0.05)',
  },
}

const SVG_STYLES = `
  .ghm-svg.is-paused * { animation-play-state: paused !important; }
  .ghm-float { transform-box: view-box; transform-origin: 120px 112px; animation: ghm-levitate 4.2s ease-in-out infinite; }
  .ghm-eye-blink { transform-box: fill-box; transform-origin: center; animation: ghm-blink 5.2s ease-in-out infinite; }
  .ghm-halo { transform-box: fill-box; transform-origin: center; opacity: 0; transform: scale(0.86); transition: opacity 280ms ease, transform 360ms cubic-bezier(0.22, 1, 0.36, 1); }
  .ghm-svg:hover .ghm-halo, .ghm-svg.is-happy .ghm-halo { opacity: 1; transform: scale(1); }
  .ghm-svg.is-happy .ghm-eyes-normal { opacity: 0; }
  .ghm-svg .ghm-eyes-happy { opacity: 0; transition: opacity 110ms ease; }
  .ghm-svg.is-happy .ghm-eyes-happy { opacity: 1; }
  .ghm-svg.is-happy .ghm-hop { animation: ghm-squash-hop 0.68s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .ghm-ripple { transform-box: view-box; transform-origin: 120px 110px; opacity: 0; }
  .ghm-svg.is-happy .ghm-ripple-1 { animation: ghm-ripple-out 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  .ghm-svg.is-happy .ghm-ripple-2 { animation: ghm-ripple-out 0.72s cubic-bezier(0.16, 1, 0.3, 1) 0.12s forwards; }
  @keyframes ghm-levitate { 0%, 100% { transform: translateY(0px) rotate(0deg); } 50% { transform: translateY(-7px) rotate(0.8deg); } }
  @keyframes ghm-blink { 0%, 84%, 90%, 100% { transform: scaleY(1); } 87% { transform: scaleY(0.08); } }
  @keyframes ghm-squash-hop { 0% { transform: translateY(0) scale(1,1); } 18% { transform: translateY(6px) scale(1.07,0.91); } 46% { transform: translateY(-13px) scale(0.95,1.06); } 74% { transform: translateY(2px) scale(1.02,0.98); } 100% { transform: translateY(0) scale(1,1); } }
  @keyframes ghm-ripple-out { 0% { transform: scale(0.72); opacity: 0.75; } 100% { transform: scale(1.55); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .ghm-svg * { animation: none !important; } }
`

export function GhostHeroMascot({
  size = 560,
  theme = 'dark',
  paused = false,
  interactive = true,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost AI Mascot',
}: GhostHeroMascotProps) {
  const uid = useId()
  const clipId = `${uid}-ghm-body`
  const svgRef = useRef<SVGSVGElement>(null)
  const eyesRef = useRef<SVGGElement>(null)
  const leanRef = useRef<SVGGElement>(null)
  const hopTimerRef = useRef<number | null>(null)
  const [happy, setHappy] = useState(false)

  useEffect(() => {
    if (!interactive || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const target = { x: 0, y: 0 }
    const curr = { x: 0, y: 0 }
    let raf = 0
    let inView = true

    const tick = () => {
      raf = 0
      if (!inView) return
      const dx = target.x - curr.x
      const dy = target.y - curr.y
      curr.x += dx * 0.11
      curr.y += dy * 0.11
      eyesRef.current?.setAttribute(
        'transform',
        `translate(${(curr.x * 11.5).toFixed(2)}, ${(curr.y * 7.5).toFixed(2)})`
      )
      if (leanRef.current) {
        leanRef.current.style.transform = `translate(${(curr.x * 4.5).toFixed(2)}px, ${(curr.y * 2.5).toFixed(2)}px) rotate(${(curr.x * 3.4).toFixed(2)}deg)`
      }
      if (Math.abs(target.x - curr.x) >= 0.002 || Math.abs(target.y - curr.y) >= 0.002) {
        raf = requestAnimationFrame(tick)
      }
    }

    const wake = () => {
      if (!raf && inView) raf = requestAnimationFrame(tick)
    }

    const onMove = (e: PointerEvent) => {
      if (!inView) return
      const rect = svgRef.current?.getBoundingClientRect()
      if (!rect) return
      const dx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(window.innerWidth * 0.42, 160)
      const dy = (e.clientY - (rect.top + rect.height / 2)) / Math.max(window.innerHeight * 0.42, 160)
      target.x = Math.max(-1, Math.min(1, dx))
      target.y = Math.max(-1, Math.min(1, dy))
      wake()
    }
    const onLeave = () => {
      target.x = 0
      target.y = 0
      wake()
    }

    const observer =
      typeof IntersectionObserver !== 'undefined' && svgRef.current
        ? new IntersectionObserver(([entry]) => {
            inView = Boolean(entry?.isIntersecting)
            if (inView) {
              wake()
            } else if (raf) {
              cancelAnimationFrame(raf)
              raf = 0
            }
          })
        : null
    if (observer && svgRef.current) observer.observe(svgRef.current)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    return () => {
      observer?.disconnect()
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [interactive, paused])

  useEffect(() => {
    return () => {
      if (hopTimerRef.current !== null) window.clearTimeout(hopTimerRef.current)
    }
  }, [])

  const triggerHop = () => {
    if (!interactive || paused) return
    if (hopTimerRef.current !== null) window.clearTimeout(hopTimerRef.current)
    setHappy(false)
    requestAnimationFrame(() => setHappy(true))
    hopTimerRef.current = window.setTimeout(() => {
      setHappy(false)
      hopTimerRef.current = null
    }, 720)
  }

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 240"
      width={size}
      height={size}
      role="img"
      aria-label={ariaLabel}
      data-cursor-clickable={interactive && !paused ? 'true' : undefined}
      onClick={triggerHop}
      style={{ ...PALETTES[theme], ...style }}
      className={[
        'ghm-svg cursor-pointer overflow-visible',
        paused && 'is-paused',
        happy && 'is-happy',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id={clipId}>
          <path d="M 66 96 C 66 56 89 40 120 40 C 151 40 174 56 174 96 L 174 176 C 174 187.5 166.5 191 159 190 C 152 189 148 180.5 141.5 180.5 C 135 180.5 131.5 190 120 190 C 108.5 190 105 180.5 98.5 180.5 C 92 180.5 88 189 81 190 C 73.5 191 66 187.5 66 176 Z" />
        </clipPath>
      </defs>
      <g transform="translate(120 120) scale(1.35) translate(-120 -115)">
        <circle className="ghm-halo" cx="120" cy="112" r="88" fill="var(--ghm-halo)" />
        <circle
          className="ghm-ripple ghm-ripple-1"
          cx="120"
          cy="110"
          r="64"
          fill="none"
          stroke="var(--ghm-ring)"
          strokeWidth="1.5"
        />
        <circle
          className="ghm-ripple ghm-ripple-2"
          cx="120"
          cy="110"
          r="64"
          fill="none"
          stroke="var(--ghm-ring)"
          strokeWidth="1.2"
        />
        <g ref={leanRef} style={{ transformOrigin: '120px 115px' }}>
          <g className="ghm-float">
            <g className="ghm-hop" style={{ transformOrigin: '120px 160px' }}>
              <path
                d="M 66 96 C 66 56 89 40 120 40 C 151 40 174 56 174 96 L 174 176 C 174 187.5 166.5 191 159 190 C 152 189 148 180.5 141.5 180.5 C 135 180.5 131.5 190 120 190 C 108.5 190 105 180.5 98.5 180.5 C 92 180.5 88 189 81 190 C 73.5 191 66 187.5 66 176 Z"
                fill="var(--ghm-body)"
              />
              <g clipPath={`url(#${clipId})`}>
                <path
                  d="M 144 36 L 180 36 L 180 196 L 158 196 L 158 106 C 158 76 154 52 144 36 Z"
                  fill="var(--ghm-shade)"
                />
                <path
                  d="M 76 92 C 76 64 92 51 114 49"
                  fill="none"
                  stroke="var(--ghm-rim)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>
              <path
                d="M 66 96 C 66 56 89 40 120 40 C 151 40 174 56 174 96 L 174 176 C 174 187.5 166.5 191 159 190 C 152 189 148 180.5 141.5 180.5 C 135 180.5 131.5 190 120 190 C 108.5 190 105 180.5 98.5 180.5 C 92 180.5 88 189 81 190 C 73.5 191 66 187.5 66 176 Z"
                fill="none"
                stroke="var(--ghm-stroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <g ref={eyesRef}>
                <g className="ghm-eyes-normal">
                  <g className="ghm-eye-blink">
                    <rect x="97" y="92" width="10" height="17" rx="5" fill="var(--ghm-eye)" />
                    <rect x="133" y="92" width="10" height="17" rx="5" fill="var(--ghm-eye)" />
                  </g>
                </g>
                <g
                  className="ghm-eyes-happy"
                  fill="none"
                  stroke="var(--ghm-eye)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M 94 103 Q 102 91 110 103" />
                  <path d="M 130 103 Q 138 91 146 103" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}

export default GhostHeroMascot