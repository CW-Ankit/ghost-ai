import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostEmptySearchProps {
  /** Preset size token ('sm' = 120px, 'md' = 160px, 'lg' = 200px) or custom width in px. */
  size?: 'sm' | 'md' | 'lg' | number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  /** Trigger the 0.85s brisk double-scan animation burst. */
  scanning?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const SIZE_MAP = {
  sm: 120,
  md: 160,
  lg: 200,
} as const

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-handle': '#52525b',
    '--g-ferrule': '#a1a1aa',
    '--g-lens': 'rgba(24, 24, 27, 0.72)',
    '--g-lens-glint': 'rgba(244, 244, 245, 0.55)',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-muted': '#71717a',
    '--g-accent': '#a1a1aa',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-handle': '#a1a1aa',
    '--g-ferrule': '#52525b',
    '--g-lens': 'rgba(255, 255, 255, 0.78)',
    '--g-lens-glint': 'rgba(24, 24, 27, 0.28)',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
    '--g-muted': '#a1a1aa',
    '--g-accent': '#71717a',
  },
}

const SVG_STYLES = `
  .ges-svg.is-paused * { animation-play-state: paused !important; }
  .ges-svg .ges-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: ges-shadow-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-slot-left {
    animation: ges-slot-left-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-slot-center {
    animation: ges-slot-center-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-slot-right {
    animation: ges-slot-right-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-ghost-rig {
    transform-box: view-box;
    transform-origin: 84px 96px;
    animation: ges-ghost-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-hand-left {
    transform-box: view-box;
    transform-origin: 58px 83px;
    animation: ges-hand-left-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-eyes-track {
    animation: ges-eyes-track-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-eyes-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: ges-eyes-blink-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-glass-rig {
    transform-box: view-box;
    transform-origin: 94px 97.5px;
    animation: ges-glass-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-lens-glint {
    animation: ges-glint-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-reticle {
    transform-box: fill-box;
    transform-origin: center;
    animation: ges-reticle-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ges-svg .ges-ticks-left {
    transform-box: fill-box;
    transform-origin: center right;
    opacity: 0;
    animation: ges-ticks-left-loop calc(4.4s / var(--speed, 1)) ease-out infinite;
  }
  .ges-svg .ges-ticks-right {
    transform-box: fill-box;
    transform-origin: center left;
    opacity: 0;
    animation: ges-ticks-right-loop calc(4.4s / var(--speed, 1)) ease-out infinite;
  }
  .ges-svg .ges-question {
    transform-box: fill-box;
    transform-origin: bottom center;
    opacity: 0;
    animation: ges-question-loop calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }

  @keyframes ges-ghost-loop {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    16% { transform: translate(-9px, -2.2px) rotate(-3.2deg); }
    22% { transform: translate(-9.5px, -4.4px) rotate(-3.6deg); }
    28% { transform: translate(-8.5px, -2px) rotate(-2.8deg); }
    42% { transform: translate(1px, -3.8px) rotate(0.8deg); }
    54% { transform: translate(8.5px, -1.8px) rotate(3.4deg); }
    61% { transform: translate(9px, -4.2px) rotate(3.8deg); }
    68% { transform: translate(8px, -2px) rotate(3deg); }
    84% { transform: translate(-0.8px, -3.4px) rotate(-0.5deg); }
  }
  @keyframes ges-shadow-loop {
    0%, 100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    16% { transform: translateX(-9px) scaleX(0.92); opacity: 0.78; }
    22% { transform: translateX(-9.5px) scaleX(0.84); opacity: 0.64; }
    28% { transform: translateX(-8.5px) scaleX(0.92); opacity: 0.78; }
    42% { transform: translateX(1px) scaleX(0.86); opacity: 0.68; }
    54% { transform: translateX(8.5px) scaleX(0.92); opacity: 0.78; }
    61% { transform: translateX(9px) scaleX(0.84); opacity: 0.64; }
    68% { transform: translateX(8px) scaleX(0.92); opacity: 0.78; }
    84% { transform: translateX(-0.8px) scaleX(0.87); opacity: 0.7; }
  }
  @keyframes ges-hand-left-loop {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    22% { transform: translate(-1.6px, -1.4px) rotate(-9deg); }
    61% { transform: translate(1.2px, -1.8px) rotate(7deg); }
  }
  @keyframes ges-eyes-track-loop {
    0%, 100% { transform: translate(0px, 0px); }
    14%, 29% { transform: translate(-2.6px, 0.5px); }
    42% { transform: translate(0.6px, 0.2px); }
    53%, 69% { transform: translate(2.8px, 0.5px); }
    84% { transform: translate(-0.4px, 0px); }
  }
  @keyframes ges-eyes-blink-loop {
    0%, 82%, 88%, 100% { transform: scaleY(1); }
    85% { transform: scaleY(0.1); }
  }
  @keyframes ges-glass-loop {
    0%, 100% { transform: translate(-5px, 0px) rotate(-2deg); }
    16% { transform: translate(-27px, 2.5px) rotate(-13deg); }
    22% { transform: translate(-28.5px, 1.5px) rotate(-15deg); }
    28% { transform: translate(-26px, 2.5px) rotate(-12deg); }
    42% { transform: translate(-4px, -0.5px) rotate(0deg); }
    54% { transform: translate(13px, 0.5px) rotate(11deg); }
    61% { transform: translate(14.5px, -0.5px) rotate(13deg); }
    68% { transform: translate(12px, 0.5px) rotate(10deg); }
    84% { transform: translate(-6px, -0.5px) rotate(-3deg); }
  }
  @keyframes ges-glint-loop {
    0%, 100% { transform: translate(0px, 0px); }
    22% { transform: translate(-2.6px, 1.4px); }
    61% { transform: translate(2.8px, -1.4px); }
  }
  @keyframes ges-reticle-loop {
    0%, 100% { opacity: 0.32; transform: scale(0.9); }
    18%, 26% { opacity: 0.95; transform: scale(1.12); }
    40% { opacity: 0.35; transform: scale(0.9); }
    56%, 65% { opacity: 0.95; transform: scale(1.12); }
    80% { opacity: 0.32; transform: scale(0.9); }
  }
  @keyframes ges-slot-left-loop {
    0%, 10%, 34%, 100% { opacity: 0.28; }
    18%, 27% { opacity: 0.95; }
  }
  @keyframes ges-slot-center-loop {
    0%, 32%, 50%, 76%, 94%, 100% { opacity: 0.28; }
    40%, 44% { opacity: 0.9; }
    83%, 87% { opacity: 0.85; }
  }
  @keyframes ges-slot-right-loop {
    0%, 48%, 74%, 100% { opacity: 0.28; }
    56%, 66% { opacity: 0.95; }
  }
  @keyframes ges-ticks-left-loop {
    0%, 26% { opacity: 0; transform: translateX(2px) scale(0.75); }
    30% { opacity: 0.85; transform: translateX(-0.5px) scale(1); }
    38%, 100% { opacity: 0; transform: translateX(-2.5px) scale(0.9); }
  }
  @keyframes ges-ticks-right-loop {
    0%, 66% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    70% { opacity: 0.85; transform: translateX(0.5px) scale(1); }
    78%, 100% { opacity: 0; transform: translateX(2.5px) scale(0.9); }
  }
  @keyframes ges-question-loop {
    0%, 60%, 88%, 100% { opacity: 0; transform: translate(2px, 6px) scale(0.65) rotate(-10deg); }
    67% { opacity: 0.95; transform: translate(0px, -1px) scale(1.04) rotate(-4deg); }
    76% { opacity: 0.92; transform: translate(-1px, -3px) scale(1) rotate(3deg); }
    84% { opacity: 0; transform: translate(-2px, -6px) scale(0.85) rotate(6deg); }
  }

  .ges-svg.is-scanning .ges-ghost-rig {
    animation: ges-burst-ghost 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ges-svg.is-scanning .ges-shadow {
    animation: ges-burst-shadow 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ges-svg.is-scanning .ges-glass-rig {
    animation: ges-burst-glass 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ges-svg.is-scanning .ges-eyes-track {
    animation: ges-burst-eyes 0.85s ease-in-out forwards !important;
  }
  .ges-svg.is-scanning .ges-reticle {
    animation: ges-burst-reticle 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-ticks-left {
    animation: ges-burst-ticks-l 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-ticks-right {
    animation: ges-burst-ticks-r 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-question {
    animation: ges-burst-question 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-slot-left {
    animation: ges-burst-slot-l 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-slot-center {
    animation: ges-burst-slot-c 0.85s ease-out forwards !important;
  }
  .ges-svg.is-scanning .ges-slot-right {
    animation: ges-burst-slot-r 0.85s ease-out forwards !important;
  }

  @keyframes ges-burst-ghost {
    0% { transform: translate(0px, 0px) rotate(0deg); }
    24% { transform: translate(-11px, -3px) rotate(-5.5deg); }
    58% { transform: translate(10px, -3.2px) rotate(5.2deg); }
    82% { transform: translate(-1.5px, -2px) rotate(-1.4deg); }
    100% { transform: translate(0px, 0px) rotate(0deg); }
  }
  @keyframes ges-burst-shadow {
    0% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    24% { transform: translateX(-11px) scaleX(0.84); opacity: 0.65; }
    58% { transform: translateX(10px) scaleX(0.84); opacity: 0.65; }
    100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
  }
  @keyframes ges-burst-glass {
    0% { transform: translate(-5px, 0px) rotate(-2deg); }
    24% { transform: translate(-30px, 2px) rotate(-18deg); }
    58% { transform: translate(16px, -0.5px) rotate(16deg); }
    82% { transform: translate(-8px, -1px) rotate(-4deg); }
    100% { transform: translate(-5px, 0px) rotate(-2deg); }
  }
  @keyframes ges-burst-eyes {
    0%, 100% { transform: translate(0px, 0px); }
    24% { transform: translate(-3.2px, 0.5px); }
    58% { transform: translate(3.2px, 0.5px); }
  }
  @keyframes ges-burst-reticle {
    0%, 100% { opacity: 0.35; transform: scale(0.9); }
    24%, 58% { opacity: 1; transform: scale(1.24); }
  }
  @keyframes ges-burst-ticks-l {
    0%, 16% { opacity: 0; transform: translateX(2px) scale(0.7); }
    26% { opacity: 0.95; transform: translateX(-1px) scale(1.06); }
    44%, 100% { opacity: 0; transform: translateX(-3px) scale(0.9); }
  }
  @keyframes ges-burst-ticks-r {
    0%, 50% { opacity: 0; transform: translateX(-2px) scale(0.7); }
    60% { opacity: 0.95; transform: translateX(1px) scale(1.06); }
    80%, 100% { opacity: 0; transform: translateX(3px) scale(0.9); }
  }
  @keyframes ges-burst-question {
    0%, 52% { opacity: 0; transform: translate(2px, 6px) scale(0.6) rotate(-10deg); }
    72% { opacity: 1; transform: translate(0px, -2px) scale(1.08) rotate(3deg); }
    100% { opacity: 0; transform: translate(-1px, -6px) scale(0.85) rotate(6deg); }
  }
  @keyframes ges-burst-slot-l {
    0%, 10%, 42%, 100% { opacity: 0.28; }
    24% { opacity: 1; }
  }
  @keyframes ges-burst-slot-c {
    0%, 28%, 54%, 100% { opacity: 0.28; }
    41% { opacity: 0.95; }
  }
  @keyframes ges-burst-slot-r {
    0%, 44%, 78%, 100% { opacity: 0.28; }
    58% { opacity: 1; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ges-svg *,
    .ges-svg.is-scanning * { animation: none !important; }
    .ges-svg .ges-question { opacity: 0.8; }
    .ges-svg .ges-reticle { opacity: 0.6; }
  }
`

export function GhostEmptySearch({
  size = 'md',
  theme = 'dark',
  speed = 1,
  paused = false,
  scanning = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost AI scanning empty search results',
}: GhostEmptySearchProps) {
  const uid = useId()
  const ghostClipId = `${uid}-ges-ghost`
  const lensClipId = `${uid}-ges-lens`

  const width = typeof size === 'number' ? size : SIZE_MAP[size]
  const height = Math.round(width * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = [
    'ges-svg',
    paused ? 'is-paused' : '',
    scanning ? 'is-scanning' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 150"
      width={width}
      height={height}
      role="img"
      aria-label={ariaLabel}
      style={svgStyle}
      className={classes}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id={ghostClipId}>
          <path d="M 58 58 C 58 39 69 32 84 32 C 99 32 110 39 110 58 L 110 104 C 110 110 105.5 112 101.5 112 C 97.5 112 95.5 106.8 92.7 106.8 C 89.9 106.8 88 112 84 112 C 80 112 78.1 106.8 75.3 106.8 C 72.5 106.8 70.5 112 66.5 112 C 62.5 112 58 110 58 104 Z" />
        </clipPath>
        <clipPath id={lensClipId}>
          <circle cx="122" cy="80" r="16.5" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="28"
          y1="132"
          x2="172"
          y2="132"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <g className="ges-slot-left" opacity="0.28">
          <line
            x1="56"
            y1="127.5"
            x2="72"
            y2="127.5"
            stroke="var(--g-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="3 4"
          />
          <circle cx="77" cy="127.5" r="1.2" fill="var(--g-accent)" />
        </g>
        <g className="ges-slot-center" opacity="0.28">
          <line
            x1="99"
            y1="127.5"
            x2="115"
            y2="127.5"
            stroke="var(--g-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="3 4"
          />
          <circle cx="120" cy="127.5" r="1.2" fill="var(--g-accent)" />
        </g>
        <g className="ges-slot-right" opacity="0.28">
          <line
            x1="139"
            y1="127.5"
            x2="155"
            y2="127.5"
            stroke="var(--g-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="3 4"
          />
          <circle cx="160" cy="127.5" r="1.2" fill="var(--g-accent)" />
        </g>
        <ellipse className="ges-shadow" cx="84" cy="131.5" rx="23" ry="3.2" fill="var(--g-shadow)" />
      </g>

      <g className="ges-ghost-rig">
        <g className="ges-question">
          <path
            d="M 46.5 28.5 C 46.5 25.4 48.8 23.6 51.4 23.6 C 54 23.6 55.8 25.3 55.8 27.6 C 55.8 29.8 54.1 30.8 52.6 31.8 C 51.6 32.5 51.1 33.2 51.1 34.4"
            fill="none"
            stroke="var(--g-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="51.1" cy="38.2" r="1.05" fill="var(--g-accent)" />
        </g>

        <g className="ges-hand-left">
          <ellipse
            cx="56.5"
            cy="83.5"
            rx="4.2"
            ry="3.2"
            transform="rotate(14 56.5 83.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>

        <g>
          <path
            d="M 58 58 C 58 39 69 32 84 32 C 99 32 110 39 110 58 L 110 104 C 110 110 105.5 112 101.5 112 C 97.5 112 95.5 106.8 92.7 106.8 C 89.9 106.8 88 112 84 112 C 80 112 78.1 106.8 75.3 106.8 C 72.5 106.8 70.5 112 66.5 112 C 62.5 112 58 110 58 104 Z"
            fill="var(--g-body)"
          />
          <g clipPath={`url(#${ghostClipId})`}>
            <path
              d="M 56 30 L 71.5 30 C 66 39 64.8 52 64.8 66 L 64.8 114 L 56 114 Z"
              fill="var(--g-shade)"
            />
          </g>
          <path
            d="M 58 58 C 58 39 69 32 84 32 C 99 32 110 39 110 58 L 110 104 C 110 110 105.5 112 101.5 112 C 97.5 112 95.5 106.8 92.7 106.8 C 89.9 106.8 88 112 84 112 C 80 112 78.1 106.8 75.3 106.8 C 72.5 106.8 70.5 112 66.5 112 C 62.5 112 58 110 58 104 Z"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <g className="ges-eyes-track">
            <g className="ges-eyes-blink">
              <rect x="75.2" y="55" width="3.6" height="5.6" rx="1.8" fill="var(--g-stroke)" />
              <rect x="89.2" y="55" width="3.6" height="5.6" rx="1.8" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>

        <g className="ges-glass-rig">
          <g transform="translate(104.2 91.1) rotate(148)">
            <rect
              x="4.6"
              y="-3.1"
              width="16.4"
              height="6.2"
              rx="3.1"
              fill="var(--g-handle)"
              stroke="var(--g-stroke)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect
              x="-0.4"
              y="-2.7"
              width="5.4"
              height="5.4"
              rx="1.4"
              fill="var(--g-ferrule)"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>

          <circle
            cx="122"
            cy="80"
            r="21"
            fill="var(--g-lens)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
          <circle
            cx="122"
            cy="80"
            r="17"
            fill="none"
            stroke="var(--g-muted)"
            strokeWidth="1"
            opacity="0.7"
          />

          <g clipPath={`url(#${lensClipId})`}>
            <g className="ges-lens-glint">
              <line
                x1="110.5"
                y1="73.5"
                x2="117.5"
                y2="66.5"
                stroke="var(--g-lens-glint)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1="111.5"
                y1="79.5"
                x2="114.5"
                y2="76.5"
                stroke="var(--g-lens-glint)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          </g>

          <g className="ges-reticle">
            <circle cx="122" cy="80" r="1.4" fill="var(--g-accent)" />
            <line
              x1="122"
              y1="74.5"
              x2="122"
              y2="76.6"
              stroke="var(--g-accent)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <line
              x1="122"
              y1="83.4"
              x2="122"
              y2="85.5"
              stroke="var(--g-accent)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <line
              x1="116.5"
              y1="80"
              x2="118.6"
              y2="80"
              stroke="var(--g-accent)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <line
              x1="125.4"
              y1="80"
              x2="127.5"
              y2="80"
              stroke="var(--g-accent)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>

          <g className="ges-ticks-left">
            <path
              d="M 96.8 73.5 A 26 26 0 0 0 96.8 86.5"
              fill="none"
              stroke="var(--g-muted)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 93.2 76.5 A 30 30 0 0 0 93.2 83.5"
              fill="none"
              stroke="var(--g-muted)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
          <g className="ges-ticks-right">
            <path
              d="M 147.2 73.5 A 26 26 0 0 1 147.2 86.5"
              fill="none"
              stroke="var(--g-muted)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 150.8 76.5 A 30 30 0 0 1 150.8 83.5"
              fill="none"
              stroke="var(--g-muted)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          <ellipse
            cx="94"
            cy="97.5"
            rx="4.6"
            ry="3.5"
            transform="rotate(-32 94 97.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>
    </svg>
  )
}

export default GhostEmptySearch
