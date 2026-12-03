import React from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostNotFoundProps {
  size?: number
  theme?: 'dark' | 'light'
  speed?: number
  paused?: boolean
  active?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-muted': '#71717a',
    '--g-subtle': '#3f3f46',
    '--g-surface': '#18181b',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-muted': '#71717a',
    '--g-subtle': '#d4d4d8',
    '--g-surface': '#f4f4f5',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
  },
}

const SVG_STYLES = `
  .gnf-svg.is-paused * { animation-play-state: paused !important; }
  .gnf-svg .gnf-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gnf-shadow-bob calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-sign-dangle {
    transform-box: view-box;
    transform-origin: 54px 66px;
    animation: gnf-sign-swing calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-sign-ticks {
    transform-box: fill-box;
    transform-origin: center left;
    opacity: 0;
  }
  .gnf-svg .gnf-ghost {
    transform-box: view-box;
    transform-origin: 132px 76px;
    animation: gnf-ghost-hover calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-eyes {
    animation: gnf-eyes-track calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gnf-eyes-blink calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-map-rig {
    transform-box: view-box;
    transform-origin: 132px 89px;
    animation: gnf-map-shift calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnf-svg .gnf-question {
    transform-box: fill-box;
    transform-origin: bottom center;
    animation: gnf-question-bob calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }

  @keyframes gnf-ghost-hover {
    0%, 100% { transform: translate(0px, 1.5px) rotate(-1.5deg); }
    28% { transform: translate(-1.5px, -3.5px) rotate(-4.5deg); }
    56% { transform: translate(1px, 0.5px) rotate(3.2deg); }
    80% { transform: translate(-0.8px, -2.8px) rotate(-1.8deg); }
  }
  @keyframes gnf-shadow-bob {
    0%, 100% { transform: scaleX(1); opacity: 0.9; }
    28% { transform: scaleX(0.85); opacity: 0.62; }
    56% { transform: scaleX(0.96); opacity: 0.84; }
    80% { transform: scaleX(0.87); opacity: 0.66; }
  }
  @keyframes gnf-sign-swing {
    0%, 100% { transform: rotate(17deg); }
    30% { transform: rotate(23deg); }
    62% { transform: rotate(13deg); }
    84% { transform: rotate(20deg); }
  }
  @keyframes gnf-eyes-track {
    0%, 100% { transform: translate(-0.5px, 1.2px); }
    25%, 42% { transform: translate(-2.6px, -0.4px); }
    58%, 78% { transform: translate(0.6px, 1.4px); }
  }
  @keyframes gnf-eyes-blink {
    0%, 74%, 80%, 100% { transform: scaleY(1); }
    77% { transform: scaleY(0.1); }
  }
  @keyframes gnf-map-shift {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    32% { transform: translate(-1px, -1.5px) rotate(-3deg); }
    64% { transform: translate(1px, 0.8px) rotate(3.5deg); }
  }
  @keyframes gnf-question-bob {
    0%, 100% { transform: translateY(0px) rotate(-4deg); opacity: 0.72; }
    50% { transform: translateY(-4.5px) rotate(5deg); opacity: 1; }
  }

  .gnf-svg.is-lost .gnf-ghost {
    animation: gnf-burst-ghost 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnf-svg.is-lost .gnf-map-rig {
    animation: gnf-burst-map 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnf-svg.is-lost .gnf-sign-dangle {
    animation: gnf-burst-sign 0.85s ease-out forwards !important;
  }
  .gnf-svg.is-lost .gnf-sign-ticks {
    animation: gnf-burst-ticks 0.8s ease-out forwards !important;
  }
  .gnf-svg.is-lost .gnf-question {
    animation: gnf-burst-q 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }

  @keyframes gnf-burst-ghost {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    24% { transform: translate(-2px, -3.5px) rotate(-7deg); }
    54% { transform: translate(2px, -2.5px) rotate(7deg); }
    78% { transform: translate(-1px, -1px) rotate(-3deg); }
  }
  @keyframes gnf-burst-map {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg) scaleY(1); }
    25% { transform: translate(0px, -2px) rotate(-14deg) scaleY(0.86); }
    52% { transform: translate(0px, -2px) rotate(14deg) scaleY(0.86); }
    76% { transform: translate(0px, 0px) rotate(-5deg) scaleY(1); }
  }
  @keyframes gnf-burst-sign {
    0% { transform: rotate(17deg); }
    20% { transform: rotate(34deg); }
    46% { transform: rotate(4deg); }
    70% { transform: rotate(26deg); }
    100% { transform: rotate(17deg); }
  }
  @keyframes gnf-burst-ticks {
    0% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    22% { opacity: 0.95; transform: translateX(1px) scale(1.06); }
    70%, 100% { opacity: 0; transform: translateX(3px) scale(0.9); }
  }
  @keyframes gnf-burst-q {
    0% { transform: translateY(0px) scale(0.9) rotate(-4deg); opacity: 0.8; }
    34% { transform: translateY(-10px) scale(1.26) rotate(8deg); opacity: 1; }
    70% { transform: translateY(-6px) scale(1.08) rotate(-4deg); opacity: 1; }
    100% { transform: translateY(0px) scale(1) rotate(-4deg); opacity: 0.85; }
  }

  @media (prefers-reduced-motion: reduce) {
    .gnf-svg *, .gnf-svg.is-lost * { animation: none !important; }
    .gnf-svg .gnf-sign-dangle { transform: rotate(18deg); }
    .gnf-svg .gnf-question { opacity: 0.9; }
  }
`

const GHOST_BODY_PATH =
  'M -25 -14 C -25 -32 -14.5 -40 0 -40 C 14.5 -40 25 -32 25 -14 L 25 28 C 25 35 20.5 37 16.5 37 C 12.5 37 10.8 32 8.3 32 C 5.8 32 4 37 0 37 C -4 37 -5.8 32 -8.3 32 C -10.8 32 -12.5 37 -16.5 37 C -20.5 37 -25 35 -25 28 Z'
const GHOST_SHADE_PATH =
  'M 11 -42 L 27 -42 L 27 40 L 17.5 40 L 17.5 -8 C 17.5 -22 15.8 -33 11 -42 Z'

export function GhostNotFound({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost floating beside a broken 404 signpost while holding an upside-down map',
}: GhostNotFoundProps) {
  const uid = React.useId()
  const clipId = `${uid}-gnf-clip`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = ['gnf-svg', paused ? 'is-paused' : '', active ? 'is-lost' : '', className]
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
        <clipPath id={clipId}>
          <path d={GHOST_BODY_PATH} />
        </clipPath>
      </defs>

      <g>
        <line
          x1="26"
          y1="134"
          x2="174"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse cx="54" cy="134" rx="16" ry="2.8" fill="var(--g-shadow)" />
        <ellipse className="gnf-shadow" cx="132" cy="134" rx="23" ry="3.2" fill="var(--g-shadow)" />
      </g>

      <g>
        <path
          d="M 50.5 133 L 50.5 87 L 53 84 L 55.5 88.5 L 57.5 85 L 57.5 133 Z"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="45"
          y1="133"
          x2="63"
          y2="133"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />

        <g transform="rotate(-7 54 78)">
          <path
            d="M 50.5 28 L 57.5 28 L 57.5 79 L 55.2 82.5 L 52.8 78 L 50.5 81.5 Z"
            fill="var(--g-surface)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="49"
            y="24.5"
            width="10"
            height="3.8"
            rx="1.6"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 72 34 L 31 34 L 22 42.5 L 31 51 L 72 51 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="35"
            y1="40.2"
            x2="63"
            y2="40.2"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <line
            x1="39"
            y1="45"
            x2="57"
            y2="45"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </g>

        <g className="gnf-sign-dangle">
          <path
            d="M 46 57.5 L 84.5 57.5 L 93 66 L 84.5 74.5 L 46 74.5 Z"
            fill="var(--g-surface)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            <path d="M 56.5 62.2 L 56.5 66.2 L 61.5 66.2 M 60.6 62.2 L 60.6 69.8" />
            <rect x="65.2" y="62.2" width="4.8" height="7.6" rx="2.4" />
            <path d="M 73.6 62.2 L 73.6 66.2 L 78.6 66.2 M 77.7 62.2 L 77.7 69.8" />
          </g>
          <circle
            cx="52"
            cy="66"
            r="1.8"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
          />
          <g className="gnf-sign-ticks" stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
            <line x1="96.5" y1="62" x2="100.5" y2="60.2" />
            <line x1="96.8" y1="69.5" x2="100.8" y2="71.2" />
          </g>
        </g>
      </g>

      <g className="gnf-ghost">
        <g className="gnf-question">
          <path
            d="M 157.5 32.5 C 157.5 29.2 159.8 27.4 162.5 27.4 C 165.2 27.4 167.1 29.1 167.1 31.5 C 167.1 33.8 165.4 34.8 163.8 35.9 C 162.8 36.6 162.2 37.3 162.2 38.6"
            fill="none"
            stroke="var(--g-muted)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="162.2" cy="42.4" r="1.15" fill="var(--g-muted)" />
        </g>

        <g transform="translate(132 76)">
          <path d={GHOST_BODY_PATH} fill="var(--g-body)" />
          <g clipPath={`url(#${clipId})`}>
            <path d={GHOST_SHADE_PATH} fill="var(--g-shade)" />
          </g>
          <path
            d={GHOST_BODY_PATH}
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g className="gnf-eyes">
            <g className="gnf-blink">
              <ellipse cx="-7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
              <ellipse cx="7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>

        <g className="gnf-map-rig">
          <path
            d="M 108 79 L 124 75.5 L 124 100.5 L 108 104 Z"
            fill="var(--g-surface)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 124 75.5 L 140 79.5 L 140 104.5 L 124 100.5 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 140 79.5 L 156 76 L 156 101 L 140 104.5 Z"
            fill="var(--g-surface)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 150 84.5 C 145 89 138 96 131 92 C 125 89 121 94.5 117 95.5"
            fill="none"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeDasharray="2.5 2.5"
          />
          <g stroke="var(--g-stroke)" strokeWidth="1.25" strokeLinecap="round">
            <line x1="112.5" y1="93.5" x2="116.5" y2="97.5" />
            <line x1="116.5" y1="93.5" x2="112.5" y2="97.5" />
          </g>
          <path
            d="M 149 91.5 L 149 96.5 M 147.2 94.5 L 149 96.8 L 150.8 94.5"
            fill="none"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse
            cx="107"
            cy="91.5"
            rx="4.2"
            ry="3.2"
            transform="rotate(-12 107 91.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
          <ellipse
            cx="157"
            cy="89"
            rx="4.2"
            ry="3.2"
            transform="rotate(12 157 89)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>
    </svg>
  )
}

export default GhostNotFound
