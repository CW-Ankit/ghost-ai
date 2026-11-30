import React from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostEmptyCanvasProps {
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
  .gec-svg.is-paused * { animation-play-state: paused !important; }
  .gec-svg .gec-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gec-shadow-bob calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-ghost {
    transform-box: view-box;
    transform-origin: 68px 76px;
    animation: gec-ghost-float calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-eyes {
    animation: gec-eyes-gaze calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gec-eyes-blink calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-point-hand {
    transform-box: view-box;
    transform-origin: 94px 77px;
    animation: gec-point-gesture calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-node-rig {
    transform-box: view-box;
    transform-origin: 140px 74px;
    animation: gec-node-breathe calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gec-svg .gec-ripple {
    transform-box: view-box;
    transform-origin: 140px 74px;
    opacity: 0;
    animation: gec-ripple-idle calc(4.4s / var(--speed, 1)) ease-out infinite;
  }
  .gec-svg .gec-node-solid {
    opacity: 0;
  }
  .gec-svg .gec-plus {
    transform-box: view-box;
    transform-origin: 140px 74px;
  }
  .gec-svg .gec-handle-tl,
  .gec-svg .gec-handle-tr,
  .gec-svg .gec-handle-bl,
  .gec-svg .gec-handle-br {
    transform-box: fill-box;
    transform-origin: center;
  }

  @keyframes gec-ghost-float {
    0%, 100% { transform: translateY(1.5px) rotate(-0.8deg); }
    50% { transform: translateY(-3.5px) rotate(1.4deg); }
  }
  @keyframes gec-shadow-bob {
    0%, 100% { transform: scaleX(1.02); opacity: 0.9; }
    50% { transform: scaleX(0.84); opacity: 0.6; }
  }
  @keyframes gec-eyes-gaze {
    0%, 100% { transform: translate(1.4px, -0.2px); }
    50% { transform: translate(2.4px, -0.5px); }
  }
  @keyframes gec-eyes-blink {
    0%, 78%, 84%, 100% { transform: scaleY(1); }
    81% { transform: scaleY(0.1); }
  }
  @keyframes gec-point-gesture {
    0%, 100% { transform: translateX(0px) rotate(0deg); }
    38%, 54% { transform: translateX(3.2px) rotate(-5deg); }
  }
  @keyframes gec-node-breathe {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.025); }
  }
  @keyframes gec-ripple-idle {
    0%, 32% { opacity: 0; transform: scale(0.95); }
    44% { opacity: 0.55; transform: scale(1.05); }
    78%, 100% { opacity: 0; transform: scale(1.24); }
  }

  .gec-svg.is-creating .gec-ghost {
    animation: gec-burst-nod 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-point-hand {
    animation: gec-burst-point 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-node-solid {
    animation: gec-burst-solid 0.85s ease-out forwards !important;
  }
  .gec-svg.is-creating .gec-plus {
    animation: gec-burst-plus 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-ripple {
    animation: gec-burst-ripple 0.82s ease-out forwards !important;
  }
  .gec-svg.is-creating .gec-handle-tl {
    animation: gec-burst-htl 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-handle-tr {
    animation: gec-burst-htr 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-handle-bl {
    animation: gec-burst-hbl 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gec-svg.is-creating .gec-handle-br {
    animation: gec-burst-hbr 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }

  @keyframes gec-burst-nod {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    24% { transform: translate(3px, 2px) rotate(3.8deg); }
    56% { transform: translate(1px, -3px) rotate(-0.8deg); }
  }
  @keyframes gec-burst-point {
    0%, 100% { transform: translateX(0px) rotate(0deg); }
    26% { transform: translateX(5.5px) rotate(-7deg); }
    62% { transform: translateX(2px) rotate(-2deg); }
  }
  @keyframes gec-burst-solid {
    0% { opacity: 0; }
    20%, 64% { opacity: 1; }
    100% { opacity: 0; }
  }
  @keyframes gec-burst-plus {
    0% { transform: rotate(0deg) scale(1); }
    42% { transform: rotate(90deg) scale(1.18); }
    100% { transform: rotate(90deg) scale(1); }
  }
  @keyframes gec-burst-ripple {
    0% { opacity: 0.9; transform: scale(0.98); }
    100% { opacity: 0; transform: scale(1.36); }
  }
  @keyframes gec-burst-htl {
    0%, 100% { transform: translate(0px, 0px); }
    35%, 62% { transform: translate(-2.6px, -2.6px); }
  }
  @keyframes gec-burst-htr {
    0%, 100% { transform: translate(0px, 0px); }
    35%, 62% { transform: translate(2.6px, -2.6px); }
  }
  @keyframes gec-burst-hbl {
    0%, 100% { transform: translate(0px, 0px); }
    35%, 62% { transform: translate(-2.6px, 2.6px); }
  }
  @keyframes gec-burst-hbr {
    0%, 100% { transform: translate(0px, 0px); }
    35%, 62% { transform: translate(2.6px, 2.6px); }
  }

  @media (prefers-reduced-motion: reduce) {
    .gec-svg *, .gec-svg.is-creating * { animation: none !important; }
    .gec-svg .gec-ripple { opacity: 0.35; transform: scale(1.12); }
  }
`

const GHOST_BODY_PATH =
  'M -25 -14 C -25 -32 -14.5 -40 0 -40 C 14.5 -40 25 -32 25 -14 L 25 28 C 25 35 20.5 37 16.5 37 C 12.5 37 10.8 32 8.3 32 C 5.8 32 4 37 0 37 C -4 37 -5.8 32 -8.3 32 C -10.8 32 -12.5 37 -16.5 37 C -20.5 37 -25 35 -25 28 Z'
const GHOST_SHADE_PATH =
  'M 11 -42 L 27 -42 L 27 40 L 17.5 40 L 17.5 -8 C 17.5 -22 15.8 -33 11 -42 Z'

export function GhostEmptyCanvas({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost floating lightly and pointing toward a faint dashed add node outline',
}: GhostEmptyCanvasProps) {
  const uid = React.useId()
  const clipId = `${uid}-gec-clip`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = ['gec-svg', paused ? 'is-paused' : '', active ? 'is-creating' : '', className]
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
        <ellipse className="gec-shadow" cx="68" cy="134" rx="22" ry="3" fill="var(--g-shadow)" />
        <ellipse cx="140" cy="134" rx="18" ry="2.4" fill="var(--g-shadow)" opacity="0.62" />
      </g>

      <g className="gec-ghost">
        <ellipse
          cx="41.5"
          cy="83.5"
          rx="4.2"
          ry="3.2"
          transform="rotate(14 41.5 83.5)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />

        <g transform="translate(68 76)">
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
          <g className="gec-eyes">
            <g className="gec-blink">
              <ellipse cx="-7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
              <ellipse cx="7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>

        <g className="gec-point-hand">
          <path
            d="M 92 75.5 L 103.5 74.5 C 105.6 74.3 106.8 75.7 106.8 77.3 C 106.8 78.9 105.6 80.2 103.5 80.3 L 92.5 81.2 C 90.4 81.4 89.2 80 89.2 78.3 C 89.2 76.7 90.3 75.6 92 75.5 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="109.5"
            y1="73.2"
            x2="112.2"
            y2="71.8"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <line
            x1="109.8"
            y1="77.2"
            x2="112.8"
            y2="77.2"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </g>
      </g>

      <g className="gec-node-rig">
        <rect
          className="gec-ripple"
          x="118"
          y="52"
          width="44"
          height="44"
          rx="8"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
        />
        <rect
          x="118"
          y="52"
          width="44"
          height="44"
          rx="8"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="4.5 3.5"
        />
        <rect
          className="gec-node-solid"
          x="118"
          y="52"
          width="44"
          height="44"
          rx="8"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />
        <rect
          className="gec-handle-tl"
          x="116"
          y="50"
          width="4"
          height="4"
          rx="0.8"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <rect
          className="gec-handle-tr"
          x="160"
          y="50"
          width="4"
          height="4"
          rx="0.8"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <rect
          className="gec-handle-bl"
          x="116"
          y="94"
          width="4"
          height="4"
          rx="0.8"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <rect
          className="gec-handle-br"
          x="160"
          y="94"
          width="4"
          height="4"
          rx="0.8"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <g className="gec-plus" stroke="var(--g-stroke)" strokeWidth="1.75" strokeLinecap="round">
          <line x1="133" y1="74" x2="147" y2="74" />
          <line x1="140" y1="67" x2="140" y2="81" />
        </g>
      </g>
    </svg>
  )
}

export default GhostEmptyCanvas
