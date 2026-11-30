import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostLockedRoomProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1.5). */
  speed?: number
  /** Pause all SVG animations cleanly in place. */
  paused?: boolean
  /** Trigger the 0.85s interactive knock, door rattle, and ghost duck burst. */
  knocking?: boolean
  /** Lock status dot & pulse ring color mode: pure monochrome or alert red. */
  accent?: 'mono' | 'alert'
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-door-frame': '#18181b',
    '--g-door-leaf': '#27272a',
    '--g-door-panel': '#3f3f46',
    '--g-keyhole-bg': '#18181b',
    '--g-keyhole-slot': '#e4e4e7',
    '--g-muted': '#71717a',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-door-frame': '#f4f4f5',
    '--g-door-leaf': '#ffffff',
    '--g-door-panel': '#d4d4d8',
    '--g-keyhole-bg': '#ffffff',
    '--g-keyhole-slot': '#18181b',
    '--g-muted': '#a1a1aa',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
  },
}

const ACCENTS: Record<'dark' | 'light', Record<'mono' | 'alert', string>> = {
  dark: { mono: '#e4e4e7', alert: '#ef4444' },
  light: { mono: '#18181b', alert: '#ef4444' },
}

const SVG_STYLES = `
  .glr-svg.is-paused * { animation-play-state: paused !important; }
  .glr-svg .glr-ghost-peek {
    transform-box: view-box;
    transform-origin: 76px 86px;
    animation: glr-peek calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-ghost-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: glr-shadow-peek calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-hand-grip {
    transform-box: view-box;
    transform-origin: 76px 80px;
    animation: glr-hand-sync calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-eyes {
    animation: glr-eyes-glance calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: glr-blink calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-door-group {
    transform-box: view-box;
    transform-origin: 107px 133px;
  }
  .glr-svg .glr-handle-pivot {
    transform-box: view-box;
    transform-origin: 122px 81px;
    animation: glr-handle-try calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-door-ticks {
    transform-box: fill-box;
    transform-origin: center left;
    opacity: 0;
    animation: glr-door-ticks-idle calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .glr-svg .glr-keyhole-float {
    transform-box: view-box;
    transform-origin: 146px 60px;
    animation: glr-keyhole-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .glr-svg .glr-pulse-ring {
    transform-box: view-box;
    transform-origin: 146px 60px;
    opacity: 0;
    animation: glr-pulse calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .glr-svg .glr-keyhole-ticks {
    transform-box: fill-box;
    transform-origin: bottom left;
    opacity: 0;
    animation: glr-keyhole-ticks-idle calc(4s / var(--speed, 1)) ease-out infinite;
  }

  @keyframes glr-peek {
    0%, 100% { transform: translate(2px, 1px) rotate(1deg); }
    24%, 52% { transform: translate(-4px, -2px) rotate(-4deg); }
    76% { transform: translate(1.2px, 0.6px) rotate(0.6deg); }
  }
  @keyframes glr-shadow-peek {
    0%, 100% { transform: translateX(2px) scaleX(0.92); opacity: 0.75; }
    24%, 52% { transform: translateX(-4px) scaleX(1.06); opacity: 0.92; }
    76% { transform: translateX(1.2px) scaleX(0.94); opacity: 0.78; }
  }
  @keyframes glr-hand-sync {
    0%, 100% { transform: translateY(1px); }
    24%, 52% { transform: translateY(-2px); }
    76% { transform: translateY(0.6px); }
  }
  @keyframes glr-eyes-glance {
    0%, 100% { transform: translate(0.5px, 0px); }
    26%, 56% { transform: translate(1.8px, -0.5px); }
    68% { transform: translate(1.5px, 0.8px); }
  }
  @keyframes glr-blink {
    0%, 41%, 47%, 100% { transform: scaleY(1); }
    44% { transform: scaleY(0.1); }
  }
  @keyframes glr-handle-try {
    0%, 58%, 74%, 100% { transform: rotate(0deg); }
    63% { transform: rotate(-10deg); }
    67% { transform: rotate(1.5deg); }
    70% { transform: rotate(-4deg); }
  }
  @keyframes glr-door-ticks-idle {
    0%, 60% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    64% { opacity: 0.9; transform: translateX(0.5px) scale(1); }
    74%, 100% { opacity: 0; transform: translateX(2.5px) scale(0.9); }
  }
  @keyframes glr-keyhole-bob {
    0%, 100% { transform: translateY(-3.5px) rotate(-2deg); }
    50% { transform: translateY(3.5px) rotate(2deg); }
  }
  @keyframes glr-pulse {
    0%, 58% { opacity: 0; transform: scale(0.88); }
    64% { opacity: 0.72; transform: scale(1.04); }
    88%, 100% { opacity: 0; transform: scale(1.45); }
  }
  @keyframes glr-keyhole-ticks-idle {
    0%, 61% { opacity: 0; transform: translate(-1.5px, 1.5px) scale(0.75); }
    65% { opacity: 0.85; transform: translate(0.5px, -0.5px) scale(1); }
    76%, 100% { opacity: 0; transform: translate(2px, -2px) scale(0.88); }
  }

  .glr-svg.is-knocking .glr-door-group {
    animation: glr-knock-door 0.85s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-handle-pivot {
    animation: glr-knock-handle 0.85s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-door-ticks {
    animation: glr-knock-ticks 0.85s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-keyhole-float {
    animation: glr-knock-keyhole 0.85s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-pulse-ring {
    animation: glr-knock-pulse 0.78s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-keyhole-ticks {
    animation: glr-knock-kh-ticks 0.82s ease-out forwards !important;
  }
  .glr-svg.is-knocking .glr-ghost-peek {
    animation: glr-knock-duck 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .glr-svg.is-knocking .glr-ghost-shadow {
    animation: glr-knock-shadow 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .glr-svg.is-knocking .glr-hand-grip {
    animation: glr-knock-hand 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }

  @keyframes glr-knock-door {
    0%, 100% { transform: translateX(0px); }
    12% { transform: translateX(-2px); }
    24% { transform: translateX(2px); }
    38% { transform: translateX(-1.5px); }
    52% { transform: translateX(1.3px); }
    66% { transform: translateX(-0.7px); }
    80% { transform: translateX(0.4px); }
  }
  @keyframes glr-knock-handle {
    0%, 100% { transform: rotate(0deg); }
    14% { transform: rotate(-16deg); }
    28% { transform: rotate(2deg); }
    44% { transform: rotate(-14deg); }
    60% { transform: rotate(1.5deg); }
    76% { transform: rotate(-4deg); }
  }
  @keyframes glr-knock-ticks {
    0% { opacity: 0; transform: translateX(-2px) scale(0.7); }
    16% { opacity: 1; transform: translateX(1px) scale(1.06); }
    44% { opacity: 0.9; transform: translateX(1.6px) scale(1.02); }
    78%, 100% { opacity: 0; transform: translateX(3.2px) scale(0.9); }
  }
  @keyframes glr-knock-keyhole {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    14% { transform: translate(-3px, -1px) rotate(-4deg); }
    28% { transform: translate(3px, 0.5px) rotate(4deg); }
    42% { transform: translate(-2.4px, -0.5px) rotate(-3deg); }
    56% { transform: translate(2px, 0.5px) rotate(2.5deg); }
    72% { transform: translate(-1px, 0px) rotate(-1deg); }
  }
  @keyframes glr-knock-pulse {
    0% { opacity: 0.95; transform: scale(0.85); }
    100% { opacity: 0; transform: scale(1.5); }
  }
  @keyframes glr-knock-kh-ticks {
    0% { opacity: 0; transform: translate(-1.5px, 1.5px) scale(0.75); }
    20% { opacity: 1; transform: translate(1px, -1px) scale(1.08); }
    75%, 100% { opacity: 0; transform: translate(3px, -3px) scale(0.9); }
  }
  @keyframes glr-knock-duck {
    0% { transform: translate(-2px, -1px) rotate(-2deg); }
    22% { transform: translate(7px, 2.5px) rotate(4.5deg); }
    52% { transform: translate(5.5px, 2px) rotate(3.2deg); }
    82% { transform: translate(-3.5px, -1.8px) rotate(-3.5deg); }
    100% { transform: translate(2px, 1px) rotate(1deg); }
  }
  @keyframes glr-knock-shadow {
    0% { transform: translateX(-2px) scaleX(1); opacity: 0.85; }
    22%, 52% { transform: translateX(6px) scaleX(0.76); opacity: 0.55; }
    82% { transform: translateX(-3.5px) scaleX(1.04); opacity: 0.9; }
    100% { transform: translateX(2px) scaleX(0.92); opacity: 0.75; }
  }
  @keyframes glr-knock-hand {
    0%, 100% { transform: translate(0px, 1px); }
    22%, 52% { transform: translate(1px, 2.2px); }
    82% { transform: translate(0px, -1.8px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .glr-svg *,
    .glr-svg.is-knocking * { animation: none !important; }
    .glr-svg .glr-pulse-ring { opacity: 0.32; transform: scale(1.16); }
  }
`

export function GhostLockedRoom({
  size = 120,
  theme = 'dark',
  speed = 1.5,
  paused = false,
  knocking = false,
  accent = 'mono',
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost peeking around a locked room door',
}: GhostLockedRoomProps) {
  const ghostClipId = useId()
  const height = Math.round(size * 0.75)

  const palette: CSSVars = {
    ...PALETTES[theme],
    '--g-accent': ACCENTS[theme][accent],
  }

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...palette,
    ...style,
  }

  const classes = [
    'glr-svg',
    paused ? 'is-paused' : '',
    knocking ? 'is-knocking' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 150"
      width={size}
      height={height}
      role="img"
      aria-label={ariaLabel}
      style={svgStyle}
      className={classes}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id={ghostClipId}>
          <path d="M 38 72 C 38 54 48.5 48 62.5 48 C 76.5 48 86 55 86 72 L 86 112 C 86 117.5 82 119.5 78.2 119.5 C 74.5 119.5 72.5 114.5 69.8 114.5 C 67.1 114.5 65.2 119.5 61.5 119.5 C 57.8 119.5 55.8 114.5 53.1 114.5 C 50.4 114.5 48.5 119.5 44.8 119.5 C 41 119.5 38 117.5 38 112 Z" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="32"
          y1="134"
          x2="168"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <ellipse cx="108" cy="134" rx="40" ry="4.5" fill="var(--g-shadow)" />
        <ellipse
          className="glr-ghost-shadow"
          cx="56"
          cy="134"
          rx="13"
          ry="2.8"
          fill="var(--g-shadow)"
        />
      </g>

      <g className="glr-ghost-peek">
        <path
          d="M 38 72 C 38 54 48.5 48 62.5 48 C 76.5 48 86 55 86 72 L 86 112 C 86 117.5 82 119.5 78.2 119.5 C 74.5 119.5 72.5 114.5 69.8 114.5 C 67.1 114.5 65.2 119.5 61.5 119.5 C 57.8 119.5 55.8 114.5 53.1 114.5 C 50.4 114.5 48.5 119.5 44.8 119.5 C 41 119.5 38 117.5 38 112 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${ghostClipId})`}>
          <path
            d="M 36 46 L 51 46 C 45.8 55 44.5 66 44.5 80 L 44.5 122 L 36 122 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M 38 72 C 38 54 48.5 48 62.5 48 C 76.5 48 86 55 86 72 L 86 112 C 86 117.5 82 119.5 78.2 119.5 C 74.5 119.5 72.5 114.5 69.8 114.5 C 67.1 114.5 65.2 119.5 61.5 119.5 C 57.8 119.5 55.8 114.5 53.1 114.5 C 50.4 114.5 48.5 119.5 44.8 119.5 C 41 119.5 38 117.5 38 112 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="glr-eyes">
          <g className="glr-blink">
            <rect x="52.5" y="70" width="3.4" height="5.4" rx="1.7" fill="var(--g-stroke)" />
            <rect x="64.5" y="70" width="3.4" height="5.4" rx="1.7" fill="var(--g-stroke)" />
          </g>
        </g>
      </g>

      <g className="glr-door-group">
        <path
          d="M 76 133 L 76 26 A 4 4 0 0 1 80 22 L 134 22 A 4 4 0 0 1 138 26 L 138 133 Z"
          fill="var(--g-door-frame)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="82"
          y="28"
          width="50"
          height="105"
          fill="var(--g-door-leaf)"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="127" y="28.8" width="4.2" height="103.4" fill="var(--g-shade)" />
        <rect
          x="90"
          y="36"
          width="34"
          height="32"
          rx="2.5"
          fill="none"
          stroke="var(--g-door-panel)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <rect
          x="90"
          y="94"
          width="34"
          height="28"
          rx="2.5"
          fill="none"
          stroke="var(--g-door-panel)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <line
          x1="82"
          y1="42"
          x2="82"
          y2="48"
          stroke="var(--g-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="82"
          y1="108"
          x2="82"
          y2="114"
          stroke="var(--g-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        <g className="glr-handle-pivot">
          <circle
            cx="122"
            cy="81"
            r="3.2"
            fill="var(--g-door-frame)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
          />
          <line
            x1="122"
            y1="81"
            x2="112"
            y2="81"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="122" cy="81" r="1.2" fill="var(--g-accent)" />
        </g>

        <g className="glr-door-ticks" stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="141.5" y1="77.5" x2="145.5" y2="75.8" />
          <line x1="142" y1="81" x2="146.5" y2="81" />
          <line x1="141.5" y1="84.5" x2="145.5" y2="86.2" />
        </g>
      </g>

      <g className="glr-hand-grip">
        <path
          d="M 73.5 75.2 L 78.6 75.2 C 80.5 75.2 81.4 76.8 81.4 79.5 C 81.4 82.2 80.5 83.8 78.6 83.8 L 73.5 83.8 C 71.9 83.8 71.2 82.2 71.2 79.5 C 71.2 76.8 71.9 75.2 73.5 75.2 Z"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="76.5"
          y1="78.2"
          x2="80.6"
          y2="78.2"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.65"
        />
        <line
          x1="76.5"
          y1="81"
          x2="80.6"
          y2="81"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>

      <g className="glr-keyhole-float">
        <circle
          className="glr-pulse-ring"
          cx="146"
          cy="60"
          r="17"
          fill="none"
          stroke="var(--g-accent)"
          strokeWidth="1.25"
        />

        <g
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 129 45.5 L 129 41 L 133.5 41" />
          <path d="M 158.5 41 L 163 41 L 163 45.5" />
          <path d="M 129 74.5 L 129 79 L 133.5 79" />
          <path d="M 158.5 79 L 163 79 L 163 74.5" />
        </g>

        <rect
          x="133"
          y="45"
          width="26"
          height="30"
          rx="7"
          fill="var(--g-keyhole-bg)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <rect
          x="136.5"
          y="48.5"
          width="19"
          height="23"
          rx="4.5"
          fill="none"
          stroke="var(--g-door-panel)"
          strokeWidth="1"
          strokeDasharray="2.5 2.5"
        />

        <circle cx="146" cy="56.5" r="3.6" fill="var(--g-keyhole-slot)" />
        <path
          d="M 144.2 59.2 L 143.4 66.5 C 143.3 67.3 143.9 68 144.7 68 L 147.3 68 C 148.1 68 148.7 67.3 148.6 66.5 L 147.8 59.2 Z"
          fill="var(--g-keyhole-slot)"
        />

        <g className="glr-keyhole-ticks" stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="164" y1="43" x2="168.5" y2="39.5" />
          <line x1="166" y1="49" x2="171" y2="48" />
        </g>
      </g>
    </svg>
  )
}

export default GhostLockedRoom
