import React from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostShieldBlockedProps {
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
  .gsb-svg.is-paused * { animation-play-state: paused !important; }
  .gsb-svg .gsb-ghost-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gsb-gshadow calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-shield-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gsb-sshadow calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-ghost {
    transform-box: view-box;
    transform-origin: 72px 78px;
    animation: gsb-peek calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-eyes {
    animation: gsb-eyes-watch calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gsb-eyes-blink calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-shield-rig {
    transform-box: view-box;
    transform-origin: 112px 78px;
    animation: gsb-shield-hold calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gsb-svg .gsb-packet-1 {
    opacity: 0;
    animation: gsb-packet-hit-1 calc(4s / var(--speed, 1)) ease-in infinite;
  }
  .gsb-svg .gsb-packet-2 {
    opacity: 0;
    animation: gsb-packet-hit-2 calc(4s / var(--speed, 1)) ease-in infinite;
  }
  .gsb-svg .gsb-deflect-arc {
    transform-box: view-box;
    transform-origin: 141px 76px;
    opacity: 0;
    animation: gsb-deflect-flash calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .gsb-svg .gsb-deflect-arc-2 {
    transform-box: view-box;
    transform-origin: 141px 76px;
    opacity: 0;
  }
  .gsb-svg .gsb-impact-ticks {
    transform-box: view-box;
    transform-origin: 143px 76px;
    opacity: 0;
    animation: gsb-ticks-flash calc(4s / var(--speed, 1)) ease-out infinite;
  }

  @keyframes gsb-peek {
    0%, 100% { transform: translate(0px, 1px) rotate(-1deg); }
    24%, 44% { transform: translate(-4px, -2.5px) rotate(-3.5deg); }
    56% { transform: translate(2.5px, 1px) rotate(1.5deg); }
    78% { transform: translate(-2.5px, -1.5px) rotate(-2deg); }
  }
  @keyframes gsb-gshadow {
    0%, 100% { transform: translateX(0px) scaleX(0.95); opacity: 0.78; }
    24%, 44% { transform: translateX(-4px) scaleX(1.06); opacity: 0.9; }
    56% { transform: translateX(2.5px) scaleX(0.84); opacity: 0.65; }
  }
  @keyframes gsb-shield-hold {
    0%, 100% { transform: translate(0px, -1.5px); }
    46% { transform: translate(0px, 1.2px); }
    54% { transform: translate(-2.2px, 0.4px) rotate(-1.2deg); }
    64% { transform: translate(0.6px, -0.5px) rotate(0.4deg); }
  }
  @keyframes gsb-sshadow {
    0%, 100% { transform: scaleX(0.94); opacity: 0.72; }
    46% { transform: scaleX(1.02); opacity: 0.9; }
  }
  @keyframes gsb-eyes-watch {
    0%, 100% { transform: translate(1.8px, -0.3px); }
    48%, 62% { transform: translate(2.6px, 0.2px); }
    82% { transform: translate(1px, -0.4px); }
  }
  @keyframes gsb-eyes-blink {
    0%, 76%, 82%, 100% { transform: scaleY(1); }
    79% { transform: scaleY(0.1); }
  }
  @keyframes gsb-packet-hit-1 {
    0%, 30% { opacity: 0; transform: translateX(28px); }
    36% { opacity: 0.9; transform: translateX(18px); }
    52% { opacity: 1; transform: translateX(0px); }
    58%, 100% { opacity: 0; transform: translateX(6px) translateY(-4px); }
  }
  @keyframes gsb-packet-hit-2 {
    0%, 34% { opacity: 0; transform: translateX(26px); }
    40% { opacity: 0.75; transform: translateX(16px); }
    53% { opacity: 0.9; transform: translateX(0px); }
    59%, 100% { opacity: 0; transform: translateX(7px) translateY(4px); }
  }
  @keyframes gsb-deflect-flash {
    0%, 50% { opacity: 0; transform: scale(0.8); }
    54% { opacity: 0.95; transform: scale(1.04); }
    68%, 100% { opacity: 0; transform: scale(1.26); }
  }
  @keyframes gsb-ticks-flash {
    0%, 50% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    55% { opacity: 0.95; transform: translateX(1px) scale(1.05); }
    67%, 100% { opacity: 0; transform: translateX(4px) scale(0.9); }
  }

  .gsb-svg.is-blocking .gsb-shield-rig {
    animation: gsb-burst-shield 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gsb-svg.is-blocking .gsb-ghost {
    animation: gsb-burst-duck 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gsb-svg.is-blocking .gsb-deflect-arc {
    animation: gsb-burst-arc-1 0.8s ease-out forwards !important;
  }
  .gsb-svg.is-blocking .gsb-deflect-arc-2 {
    animation: gsb-burst-arc-2 0.8s ease-out forwards !important;
  }
  .gsb-svg.is-blocking .gsb-impact-ticks {
    animation: gsb-burst-ticks 0.8s ease-out forwards !important;
  }

  @keyframes gsb-burst-shield {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    16% { transform: translate(4px, -1px) rotate(2.5deg); }
    36% { transform: translate(-3.2px, 0.5px) rotate(-2deg); }
    62% { transform: translate(1.2px, 0px) rotate(0.6deg); }
  }
  @keyframes gsb-burst-duck {
    0% { transform: translate(-2px, -1px) rotate(-2deg); }
    24%, 48% { transform: translate(8px, 3px) rotate(4deg); }
    80% { transform: translate(-4.5px, -2px) rotate(-3.5deg); }
    100% { transform: translate(0px, 1px) rotate(-1deg); }
  }
  @keyframes gsb-burst-arc-1 {
    0% { opacity: 0; transform: scale(0.78); }
    20% { opacity: 1; transform: scale(1.06); }
    62%, 100% { opacity: 0; transform: scale(1.34); }
  }
  @keyframes gsb-burst-arc-2 {
    0%, 16% { opacity: 0; transform: scale(0.85); }
    36% { opacity: 0.92; transform: scale(1.16); }
    85%, 100% { opacity: 0; transform: scale(1.48); }
  }
  @keyframes gsb-burst-ticks {
    0% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    22% { opacity: 1; transform: translateX(2px) scale(1.12); }
    72%, 100% { opacity: 0; transform: translateX(6px) scale(0.9); }
  }

  @media (prefers-reduced-motion: reduce) {
    .gsb-svg *, .gsb-svg.is-blocking * { animation: none !important; }
    .gsb-svg .gsb-deflect-arc, .gsb-svg .gsb-impact-ticks { opacity: 0.7; }
    .gsb-svg .gsb-packet-1 { opacity: 0.65; transform: translateX(8px); }
  }
`

const GHOST_BODY_PATH =
  'M -25 -14 C -25 -32 -14.5 -40 0 -40 C 14.5 -40 25 -32 25 -14 L 25 28 C 25 35 20.5 37 16.5 37 C 12.5 37 10.8 32 8.3 32 C 5.8 32 4 37 0 37 C -4 37 -5.8 32 -8.3 32 C -10.8 32 -12.5 37 -16.5 37 C -20.5 37 -25 35 -25 28 Z'
const GHOST_SHADE_PATH =
  'M 11 -42 L 27 -42 L 27 40 L 17.5 40 L 17.5 -8 C 17.5 -22 15.8 -33 11 -42 Z'

export function GhostShieldBlocked({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost peeking cautiously past a raised shield deflecting incoming blocked signals',
}: GhostShieldBlockedProps) {
  const uid = React.useId()
  const clipId = `${uid}-gsb-clip`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = ['gsb-svg', paused ? 'is-paused' : '', active ? 'is-blocking' : '', className]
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
          x2="176"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse className="gsb-ghost-shadow" cx="72" cy="134" rx="20" ry="3" fill="var(--g-shadow)" />
        <ellipse className="gsb-shield-shadow" cx="114" cy="134" rx="24" ry="3.2" fill="var(--g-shadow)" />
      </g>

      <g className="gsb-ghost">
        <g transform="translate(72 78)">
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
          <g className="gsb-eyes">
            <g className="gsb-blink">
              <ellipse cx="-7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
              <ellipse cx="7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>
      </g>

      <g className="gsb-shield-rig">
        <path
          d="M 112 36 L 138 44.5 L 138 77 C 138 97.5 126.5 111 112 118.5 C 97.5 111 86 97.5 86 77 L 86 44.5 Z"
          fill="var(--g-surface)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 112 42.5 L 132.2 49.2 L 132.2 76.5 C 132.2 93.2 123 104.2 112 110.8 C 101 104.2 91.8 93.2 91.8 76.5 L 91.8 49.2 Z"
          fill="none"
          stroke="var(--g-subtle)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="110.2" y="57.5" width="3.6" height="19.5" rx="1.8" fill="var(--g-stroke)" />
        <circle cx="112" cy="84.8" r="2.2" fill="var(--g-stroke)" />
        <ellipse
          cx="90"
          cy="46.5"
          rx="4.2"
          ry="3.1"
          transform="rotate(-22 90 46.5)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />
        <path
          d="M 82 77 L 88.5 77 C 90.6 77 91.5 78.7 91.5 81.2 C 91.5 83.7 90.6 85.4 88.5 85.4 L 82 85.4 C 80.2 85.4 79.4 83.7 79.4 81.2 C 79.4 78.7 80.2 77 82 77 Z"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="85.8"
          y1="80"
          x2="90.2"
          y2="80"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.6"
        />
        <line
          x1="85.8"
          y1="82.6"
          x2="90.2"
          y2="82.6"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>

      <g>
        <g className="gsb-packet-1">
          <line
            x1="145"
            y1="68"
            x2="159"
            y2="68"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="145" cy="68" r="1.5" fill="var(--g-stroke)" />
        </g>
        <g className="gsb-packet-2">
          <line
            x1="145"
            y1="83"
            x2="156"
            y2="83"
            stroke="var(--g-muted)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="145" cy="83" r="1.35" fill="var(--g-muted)" />
        </g>
        <path
          className="gsb-deflect-arc"
          d="M 143 58 A 24 24 0 0 1 143 94"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          className="gsb-deflect-arc-2"
          d="M 148 54 A 29 29 0 0 1 148 98"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <g className="gsb-impact-ticks" stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="150" y1="64" x2="155" y2="60.5" />
          <line x1="150" y1="88" x2="155" y2="91.5" />
        </g>
      </g>
    </svg>
  )
}

export default GhostShieldBlocked
