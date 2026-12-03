import React from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostConnectingProps {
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
  .gcn-svg.is-paused * { animation-play-state: paused !important; }
  .gcn-svg .gcn-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gcn-shadow-bob calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-ghost {
    transform-box: view-box;
    transform-origin: 100px 72px;
    animation: gcn-ghost-bob calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-eyes {
    animation: gcn-eyes-track calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gcn-eyes-blink calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-hand-l {
    transform-box: view-box;
    transform-origin: 73px 78px;
    animation: gcn-hand-l-wave calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-hand-r {
    transform-box: view-box;
    transform-origin: 127px 78px;
    animation: gcn-hand-r-wave calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-signal-flow {
    stroke-dasharray: 7 11;
    animation: gcn-dash-flow calc(1.6s / var(--speed, 1)) linear infinite;
  }
  .gcn-svg .gcn-mid-diamond {
    transform-box: view-box;
    transform-origin: 100px 92px;
    animation: gcn-diamond-spin calc(3.2s / var(--speed, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
  }
  .gcn-svg .gcn-node-l {
    transform-box: view-box;
    transform-origin: 36px 76px;
    animation: gcn-node-l-float calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-node-r {
    transform-box: view-box;
    transform-origin: 164px 76px;
    animation: gcn-node-r-float calc(3.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gcn-svg .gcn-ring-l {
    transform-box: view-box;
    transform-origin: 36px 76px;
    opacity: 0;
    animation: gcn-ring-pulse calc(3.2s / var(--speed, 1)) ease-out infinite;
  }
  .gcn-svg .gcn-ring-r {
    transform-box: view-box;
    transform-origin: 164px 76px;
    opacity: 0;
    animation: gcn-ring-pulse calc(3.2s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(-1.6s / var(--speed, 1));
  }

  @keyframes gcn-ghost-bob {
    0%, 100% { transform: translateY(1.8px); }
    50% { transform: translateY(-3.2px); }
  }
  @keyframes gcn-shadow-bob {
    0%, 100% { transform: scaleX(1.02); opacity: 0.9; }
    50% { transform: scaleX(0.85); opacity: 0.6; }
  }
  @keyframes gcn-eyes-track {
    0%, 100% { transform: translate(-2.2px, 0.2px); }
    50% { transform: translate(2.2px, 0.2px); }
  }
  @keyframes gcn-eyes-blink {
    0%, 80%, 86%, 100% { transform: scaleY(1); }
    83% { transform: scaleY(0.1); }
  }
  @keyframes gcn-hand-l-wave {
    0%, 100% { transform: translateY(0px) rotate(4deg); }
    50% { transform: translateY(-3px) rotate(-6deg); }
  }
  @keyframes gcn-hand-r-wave {
    0%, 100% { transform: translateY(-3px) rotate(6deg); }
    50% { transform: translateY(0px) rotate(-4deg); }
  }
  @keyframes gcn-dash-flow {
    from { stroke-dashoffset: 36; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes gcn-diamond-spin {
    0%, 20% { transform: rotate(0deg) scale(1); }
    50%, 70% { transform: rotate(90deg) scale(1.12); }
    100% { transform: rotate(180deg) scale(1); }
  }
  @keyframes gcn-node-l-float {
    0%, 100% { transform: translateY(-2.4px); }
    50% { transform: translateY(2.2px); }
  }
  @keyframes gcn-node-r-float {
    0%, 100% { transform: translateY(2.2px); }
    50% { transform: translateY(-2.4px); }
  }
  @keyframes gcn-ring-pulse {
    0% { opacity: 0; transform: scale(0.85); }
    18% { opacity: 0.72; }
    62%, 100% { opacity: 0; transform: scale(1.75); }
  }

  .gcn-svg.is-syncing .gcn-ghost {
    animation: gcn-burst-nod 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gcn-svg.is-syncing .gcn-signal-flow {
    animation: gcn-burst-flow 0.42s linear infinite !important;
  }
  .gcn-svg.is-syncing .gcn-mid-diamond {
    animation: gcn-burst-diamond 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gcn-svg.is-syncing .gcn-node-l,
  .gcn-svg.is-syncing .gcn-node-r {
    animation: gcn-burst-node 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gcn-svg.is-syncing .gcn-ring-l,
  .gcn-svg.is-syncing .gcn-ring-r {
    animation: gcn-burst-ring 0.8s ease-out forwards !important;
    animation-delay: 0s !important;
  }

  @keyframes gcn-burst-nod {
    0%, 100% { transform: translateY(0px); }
    28% { transform: translateY(3.6px); }
    62% { transform: translateY(-4px); }
  }
  @keyframes gcn-burst-flow {
    from { stroke-dashoffset: 36; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes gcn-burst-diamond {
    0% { transform: rotate(0deg) scale(1); }
    50% { transform: rotate(180deg) scale(1.38); }
    100% { transform: rotate(360deg) scale(1); }
  }
  @keyframes gcn-burst-node {
    0%, 100% { transform: scale(1); }
    35% { transform: scale(1.14); }
  }
  @keyframes gcn-burst-ring {
    0% { opacity: 0.95; transform: scale(0.88); }
    100% { opacity: 0; transform: scale(2.05); }
  }

  @media (prefers-reduced-motion: reduce) {
    .gcn-svg *, .gcn-svg.is-syncing * { animation: none !important; }
    .gcn-svg .gcn-ring-l, .gcn-svg .gcn-ring-r { opacity: 0.35; transform: scale(1.25); }
  }
`

const GHOST_BODY_PATH =
  'M -25 -14 C -25 -32 -14.5 -40 0 -40 C 14.5 -40 25 -32 25 -14 L 25 28 C 25 35 20.5 37 16.5 37 C 12.5 37 10.8 32 8.3 32 C 5.8 32 4 37 0 37 C -4 37 -5.8 32 -8.3 32 C -10.8 32 -12.5 37 -16.5 37 C -20.5 37 -25 35 -25 28 Z'
const GHOST_SHADE_PATH =
  'M 11 -42 L 27 -42 L 27 40 L 17.5 40 L 17.5 -8 C 17.5 -22 15.8 -33 11 -42 Z'

export function GhostConnecting({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost connecting two levitating layout nodes with an animated signal flow',
}: GhostConnectingProps) {
  const uid = React.useId()
  const clipId = `${uid}-gcn-clip`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = ['gcn-svg', paused ? 'is-paused' : '', active ? 'is-syncing' : '', className]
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
          x1="22"
          y1="134"
          x2="178"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse cx="36" cy="134" rx="10" ry="1.8" fill="var(--g-shadow)" opacity="0.65" />
        <ellipse className="gcn-shadow" cx="100" cy="134" rx="23" ry="3.2" fill="var(--g-shadow)" />
        <ellipse cx="164" cy="134" rx="10" ry="1.8" fill="var(--g-shadow)" opacity="0.65" />
      </g>

      <g>
        <path
          d="M 48 76 C 66 76 74 92 100 92 C 126 92 134 76 152 76"
          fill="none"
          stroke="var(--g-subtle)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          className="gcn-signal-flow"
          d="M 48 76 C 66 76 74 92 100 92 C 126 92 134 76 152 76"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      <g className="gcn-ghost">
        <g transform="translate(100 70)">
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
          <g className="gcn-eyes">
            <g className="gcn-blink">
              <ellipse cx="-7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
              <ellipse cx="7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>

        <g className="gcn-hand-l">
          <ellipse
            cx="70"
            cy="78"
            rx="4.4"
            ry="3.3"
            transform="rotate(-14 70 78)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
        <g className="gcn-hand-r">
          <ellipse
            cx="130"
            cy="78"
            rx="4.4"
            ry="3.3"
            transform="rotate(14 130 78)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>

      <g className="gcn-mid-diamond">
        <rect
          x="96.2"
          y="88.2"
          width="7.6"
          height="7.6"
          rx="1.4"
          transform="rotate(45 100 92)"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="100" cy="92" r="1.35" fill="var(--g-stroke)" />
      </g>

      <g className="gcn-node-l">
        <circle
          className="gcn-ring-l"
          cx="36"
          cy="76"
          r="16"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
        />
        <rect
          x="24"
          y="64"
          width="24"
          height="24"
          rx="4.5"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <line
          x1="28.5"
          y1="71"
          x2="43.5"
          y2="71"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <rect
          x="28.5"
          y="75.5"
          width="7"
          height="7"
          rx="1.2"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
        />
        <line
          x1="38.5"
          y1="77.2"
          x2="43.5"
          y2="77.2"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          x1="38.5"
          y1="81.2"
          x2="42.5"
          y2="81.2"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <rect
          x="22.3"
          y="62.3"
          width="3.4"
          height="3.4"
          rx="0.6"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
        />
        <rect
          x="46.3"
          y="62.3"
          width="3.4"
          height="3.4"
          rx="0.6"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
        />
        <rect
          x="22.3"
          y="86.3"
          width="3.4"
          height="3.4"
          rx="0.6"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
        />
        <rect
          x="46.3"
          y="86.3"
          width="3.4"
          height="3.4"
          rx="0.6"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
        />
      </g>

      <g className="gcn-node-r">
        <circle
          className="gcn-ring-r"
          cx="164"
          cy="76"
          r="16"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
        />
        <rect
          x="154"
          y="66"
          width="20"
          height="20"
          rx="3.5"
          transform="rotate(45 164 76)"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="164" cy="76" r="3" fill="var(--g-stroke)" />
        <g stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="164" y1="56.5" x2="164" y2="59" />
          <line x1="164" y1="93" x2="164" y2="95.5" />
          <line x1="181" y1="76" x2="183.5" y2="76" />
        </g>
      </g>
    </svg>
  )
}

export const GhostLoadingCanvas = GhostConnecting

export default GhostConnecting
