import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostErrorTrippedProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Electric spark highlight color preset. */
  accent?: 'mono' | 'amber' | 'red'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations cleanly in place. */
  paused?: boolean
  /** Trigger the 850ms interactive plug-lunge & double-spark zap burst. */
  zapping?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-cable': '#a1a1aa',
    '--g-plug': '#18181b',
    '--g-metal': '#d4d4d8',
    '--g-socket': '#18181b',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-dizzy': '#a1a1aa',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-cable': '#3f3f46',
    '--g-plug': '#f4f4f5',
    '--g-metal': '#52525b',
    '--g-socket': '#f4f4f5',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
    '--g-dizzy': '#71717a',
  },
}

const ACCENTS: Record<'dark' | 'light', Record<'mono' | 'amber' | 'red', CSSVars>> = {
  dark: {
    mono: { '--g-spark': '#f4f4f5' },
    amber: { '--g-spark': '#f59e0b' },
    red: { '--g-spark': '#ef4444' },
  },
  light: {
    mono: { '--g-spark': '#18181b' },
    amber: { '--g-spark': '#d97706' },
    red: { '--g-spark': '#dc2626' },
  },
}

const SVG_STYLES = `
  .get-svg.is-paused * { animation-play-state: paused !important; }
  .get-svg .get-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: get-shadow-sway calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-socket-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: get-socket-shadow-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-ghost-rig {
    transform-box: view-box;
    transform-origin: 76px 76px;
    animation: get-woozy-float calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-hand-left {
    transform-box: view-box;
    transform-origin: 50px 79px;
    animation: get-hand-balance calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-halo-rig {
    transform-box: view-box;
    transform-origin: 76px 23px;
    animation: get-halo-tilt calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-dizzy-x {
    animation: get-dizzy-orbit-x calc(2s / var(--speed, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
  }
  .get-svg .get-dizzy-y {
    animation: get-dizzy-orbit-y calc(2s / var(--speed, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
  }
  .get-svg .get-d1-x { animation-delay: 0s; }
  .get-svg .get-d1-y { animation-delay: calc(-0.5s / var(--speed, 1)); }
  .get-svg .get-d2-x { animation-delay: calc(-1s / var(--speed, 1)); }
  .get-svg .get-d2-y { animation-delay: calc(-1.5s / var(--speed, 1)); }
  .get-svg .get-pupils {
    animation: get-face-glance calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-eyes-flinch {
    transform-box: fill-box;
    transform-origin: center;
    animation: get-face-flinch calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-plug-rig {
    transform-box: view-box;
    transform-origin: 106px 82px;
    animation: get-plug-twitch calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-socket-rig {
    transform-box: view-box;
    transform-origin: 163px 82px;
    animation: get-socket-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-disconnect-line {
    animation: get-disconnect-pulse calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .get-svg .get-spark-bolt {
    transform-box: view-box;
    transform-origin: 143.5px 81.5px;
    opacity: 0;
    animation: get-spark-snap calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .get-svg .get-spark-ticks {
    transform-box: view-box;
    transform-origin: 143.5px 81.5px;
    opacity: 0;
    animation: get-spark-ticks-snap calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .get-svg .get-spark-ring {
    transform-box: view-box;
    transform-origin: 143.5px 81.5px;
    opacity: 0;
    animation: get-spark-ring-snap calc(4s / var(--speed, 1)) ease-out infinite;
  }

  @keyframes get-woozy-float {
    0%, 100% { transform: translate(0px, 2.5px) rotate(-2.8deg); }
    25% { transform: translate(-1.8px, -3.2px) rotate(-3.5deg); }
    50% { transform: translate(1.2px, 1.8px) rotate(2.8deg); }
    75% { transform: translate(-1.4px, -3.5px) rotate(-1.6deg); }
  }
  @keyframes get-shadow-sway {
    0%, 100% { transform: translateX(0px) scaleX(1.02); opacity: 0.9; }
    25% { transform: translateX(-2px) scaleX(0.84); opacity: 0.62; }
    50% { transform: translateX(1.5px) scaleX(0.98); opacity: 0.86; }
    75% { transform: translateX(-1.5px) scaleX(0.82); opacity: 0.6; }
  }
  @keyframes get-hand-balance {
    0%, 100% { transform: rotate(0deg); }
    25% { transform: rotate(-10deg); }
    50% { transform: rotate(8deg); }
    75% { transform: rotate(-7deg); }
  }
  @keyframes get-halo-tilt {
    0%, 100% { transform: rotate(-4deg) translateY(0px); }
    50% { transform: rotate(5deg) translateY(-1.5px); }
  }
  @keyframes get-dizzy-orbit-x {
    0% { transform: translateX(19px); }
    50% { transform: translateX(-19px); }
    100% { transform: translateX(19px); }
  }
  @keyframes get-dizzy-orbit-y {
    0% { transform: translateY(5.2px) scale(1.08); }
    50% { transform: translateY(-5.2px) scale(0.82); }
    100% { transform: translateY(5.2px) scale(1.08); }
  }
  @keyframes get-face-glance {
    0%, 16%, 100% { transform: translate(0.8px, 0.3px); }
    22%, 34% { transform: translate(2.1px, 0.8px); }
    48%, 58% { transform: translate(-0.4px, -0.4px); }
    64%, 76% { transform: translate(2.1px, 0.8px); }
  }
  @keyframes get-face-flinch {
    0%, 20%, 29%, 62%, 71%, 100% { transform: scaleY(1); }
    24% { transform: scaleY(0.18); }
    66% { transform: scaleY(0.18); }
  }
  @keyframes get-plug-twitch {
    0%, 19%, 34%, 61%, 76%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    23% { transform: translate(-2.6px, -0.8px) rotate(-4.5deg); }
    28% { transform: translate(1px, 0.4px) rotate(2deg); }
    65% { transform: translate(-2.4px, -0.8px) rotate(-4deg); }
    70% { transform: translate(0.8px, 0.3px) rotate(1.6deg); }
  }
  @keyframes get-socket-bob {
    0%, 100% { transform: translateY(-2.4px) rotate(1.2deg); }
    50% { transform: translateY(2.4px) rotate(-1.2deg); }
  }
  @keyframes get-socket-shadow-bob {
    0%, 100% { transform: scaleX(0.88); opacity: 0.55; }
    50% { transform: scaleX(1.04); opacity: 0.82; }
  }
  @keyframes get-disconnect-pulse {
    0%, 100% { opacity: 0.35; }
    24%, 66% { opacity: 0.9; }
    50% { opacity: 0.25; }
  }
  @keyframes get-spark-snap {
    0%, 20.5%, 31%, 62.5%, 73%, 100% { opacity: 0; transform: scale(0.55) rotate(-6deg); }
    23% { opacity: 1; transform: scale(1.08) rotate(2deg); }
    27% { opacity: 0.85; transform: scale(0.95) rotate(-2deg); }
    65% { opacity: 1; transform: scale(1.08) rotate(3deg); }
    69% { opacity: 0.85; transform: scale(0.94) rotate(-2deg); }
  }
  @keyframes get-spark-ticks-snap {
    0%, 21%, 32%, 63%, 74%, 100% { opacity: 0; transform: scale(0.5); }
    24% { opacity: 0.95; transform: scale(1.06); }
    29% { opacity: 0; transform: scale(1.28); }
    66% { opacity: 0.95; transform: scale(1.06); }
    71% { opacity: 0; transform: scale(1.28); }
  }
  @keyframes get-spark-ring-snap {
    0%, 21%, 34%, 63%, 76%, 100% { opacity: 0; transform: scale(0.55); }
    23% { opacity: 0.85; transform: scale(0.92); }
    32% { opacity: 0; transform: scale(1.75); }
    65% { opacity: 0.85; transform: scale(0.92); }
    74% { opacity: 0; transform: scale(1.75); }
  }

  .get-svg.is-zapping .get-ghost-rig {
    animation: get-zap-recoil 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .get-svg.is-zapping .get-shadow {
    animation: get-zap-shadow 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .get-svg.is-zapping .get-halo-rig {
    animation: get-zap-halo 0.85s ease-out forwards !important;
  }
  .get-svg.is-zapping .get-plug-rig {
    animation: get-zap-lunge 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .get-svg.is-zapping .get-eyes-flinch {
    animation: get-zap-flinch 0.85s ease-out forwards !important;
  }
  .get-svg.is-zapping .get-socket-rig {
    animation: get-zap-socket 0.85s ease-out forwards !important;
  }
  .get-svg.is-zapping .get-spark-bolt {
    animation: get-zap-bolt 0.85s ease-out forwards !important;
  }
  .get-svg.is-zapping .get-spark-ticks {
    animation: get-zap-ticks 0.85s ease-out forwards !important;
  }
  .get-svg.is-zapping .get-spark-ring {
    animation: get-zap-ring 0.85s ease-out forwards !important;
  }

  @keyframes get-zap-recoil {
    0% { transform: translate(0px, 0px) rotate(0deg); }
    18% { transform: translate(3.5px, 0.5px) rotate(3deg); }
    42% { transform: translate(-7px, -2.5px) rotate(-7.5deg); }
    72% { transform: translate(-2.5px, 1px) rotate(-2.5deg); }
    100% { transform: translate(0px, 2.5px) rotate(-2.8deg); }
  }
  @keyframes get-zap-shadow {
    0%, 100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    18% { transform: translateX(3.5px) scaleX(0.96); opacity: 0.85; }
    42% { transform: translateX(-7px) scaleX(0.82); opacity: 0.6; }
  }
  @keyframes get-zap-halo {
    0% { transform: rotate(0deg) scale(1); }
    30% { transform: rotate(-16deg) scale(1.12); }
    60% { transform: rotate(14deg) scale(1.06); }
    100% { transform: rotate(-4deg) scale(1); }
  }
  @keyframes get-zap-lunge {
    0% { transform: translate(0px, 0px) rotate(0deg); }
    18% { transform: translate(7.5px, -0.5px) rotate(-4deg); }
    36% { transform: translate(-4px, -1.5px) rotate(-7deg); }
    58% { transform: translate(2.5px, 0.5px) rotate(2deg); }
    100% { transform: translate(0px, 0px) rotate(0deg); }
  }
  @keyframes get-zap-flinch {
    0%, 12%, 44%, 100% { transform: scaleY(1); }
    22%, 34% { transform: scaleY(0.14); }
  }
  @keyframes get-zap-socket {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    22% { transform: translate(3.5px, -1px) rotate(4deg); }
    42% { transform: translate(-1.5px, 1px) rotate(-2deg); }
    68% { transform: translate(1px, -0.5px) rotate(1deg); }
  }
  @keyframes get-zap-bolt {
    0%, 10%, 40%, 66%, 100% { opacity: 0; transform: scale(0.5); }
    20% { opacity: 1; transform: scale(1.25) rotate(4deg); }
    32% { opacity: 0.9; transform: scale(1.05) rotate(-5deg); }
    48% { opacity: 1; transform: scale(1.18) rotate(5deg); }
    58% { opacity: 0.85; transform: scale(0.95) rotate(-3deg); }
  }
  @keyframes get-zap-ticks {
    0%, 12%, 72%, 100% { opacity: 0; transform: scale(0.5); }
    22% { opacity: 1; transform: scale(1.18); }
    38% { opacity: 0.3; transform: scale(1.42); }
    50% { opacity: 1; transform: scale(1.24); }
    68% { opacity: 0; transform: scale(1.55); }
  }
  @keyframes get-zap-ring {
    0%, 12% { opacity: 0; transform: scale(0.55); }
    20% { opacity: 0.95; transform: scale(0.95); }
    46% { opacity: 0; transform: scale(2.2); }
    48% { opacity: 0.85; transform: scale(0.9); }
    82%, 100% { opacity: 0; transform: scale(2.35); }
  }
  @media (prefers-reduced-motion: reduce) {
    .get-svg *,
    .get-svg.is-zapping * { animation: none !important; }
    .get-svg .get-d1-x { transform: translateX(-16px); }
    .get-svg .get-d1-y { transform: translateY(-2px); }
    .get-svg .get-d2-x { transform: translateX(16px); }
    .get-svg .get-d2-y { transform: translateY(2px); }
    .get-svg .get-spark-bolt,
    .get-svg .get-spark-ticks { opacity: 0.88; }
  }
`

export function GhostErrorTripped({
  size = 160,
  theme = 'dark',
  accent = 'mono',
  speed = 1,
  paused = false,
  zapping = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Dizzy Ghost holding an unplugged cable with a tiny spark',
}: GhostErrorTrippedProps) {
  const clipId = useId()
  const height = Math.round(size * 0.75)
  const accentTokens = ACCENTS[theme][accent]

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...accentTokens,
    ...style,
  }

  const classes = [
    'get-svg',
    paused ? 'is-paused' : '',
    zapping ? 'is-zapping' : '',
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
        <clipPath id={clipId}>
          <path d="M 50 61 C 50 42 61 34 76 34 C 91 34 102 42 102 61 L 102 105 C 102 111.5 97.5 113.5 93.5 113.5 C 89.5 113.5 87.5 108 84.7 108 C 81.9 108 80 113.5 76 113.5 C 72 113.5 70.1 108 67.3 108 C 64.5 108 62.5 113.5 58.5 113.5 C 54.5 113.5 50 111.5 50 105 Z" />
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
          strokeDasharray="4 4"
        />
        <ellipse className="get-shadow" cx="76" cy="134" rx="25" ry="3.2" fill="var(--g-shadow)" />
        <ellipse
          className="get-socket-shadow"
          cx="163"
          cy="134"
          rx="11"
          ry="2"
          fill="var(--g-shadow)"
          opacity="0.65"
        />
      </g>

      <g className="get-socket-rig">
        <path
          d="M 171 82 L 179 82 C 184 82 186 85.5 186 90.5 L 186 95"
          fill="none"
          stroke="var(--g-cable)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          className="get-disconnect-line"
          x1="136.5"
          y1="82"
          x2="152.5"
          y2="82"
          stroke="var(--g-dizzy)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="2.5 3"
        />
        <rect
          x="155"
          y="73"
          width="16"
          height="18"
          rx="3.2"
          fill="var(--g-socket)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <line
          x1="162.5"
          y1="74"
          x2="162.5"
          y2="90"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          opacity="0.35"
        />
        <line
          x1="158.5"
          y1="78"
          x2="158.5"
          y2="80.6"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="158.5"
          y1="83.4"
          x2="158.5"
          y2="86"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="166.8" cy="77.5" r="1.15" fill="var(--g-spark)" />
      </g>

      <g className="get-ghost-rig">
        <path
          d="M 106 83 C 102 104 94 123 74 125 C 55 127 42 122 39 116 C 36.5 111 43.5 109.5 44.5 115 C 45.8 122 32 126 21 124"
          fill="none"
          stroke="var(--g-cable)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g className="get-halo-rig">
          <g transform="translate(76 23) rotate(-8)">
            <ellipse
              cx="0"
              cy="0"
              rx="19.5"
              ry="5.2"
              fill="none"
              stroke="var(--g-dizzy)"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeDasharray="3 3.5"
              opacity="0.65"
            />
            <g className="get-dizzy-x get-d1-x">
              <g className="get-dizzy-y get-d1-y">
                <line
                  x1="-2.4"
                  y1="0"
                  x2="2.4"
                  y2="0"
                  stroke="var(--g-dizzy)"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <line
                  x1="0"
                  y1="-2.4"
                  x2="0"
                  y2="2.4"
                  stroke="var(--g-dizzy)"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </g>
            </g>
            <g className="get-dizzy-x get-d2-x">
              <g className="get-dizzy-y get-d2-y">
                <rect
                  x="-2.1"
                  y="-2.1"
                  width="4.2"
                  height="4.2"
                  rx="0.5"
                  transform="rotate(45)"
                  fill="var(--g-body)"
                  stroke="var(--g-dizzy)"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
        </g>

        <g className="get-hand-left">
          <ellipse
            cx="45.2"
            cy="77.5"
            rx="4.9"
            ry="3.4"
            transform="rotate(-24 45.2 77.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>

        <path
          d="M 50 61 C 50 42 61 34 76 34 C 91 34 102 42 102 61 L 102 105 C 102 111.5 97.5 113.5 93.5 113.5 C 89.5 113.5 87.5 108 84.7 108 C 81.9 108 80 113.5 76 113.5 C 72 113.5 70.1 108 67.3 108 C 64.5 108 62.5 113.5 58.5 113.5 C 54.5 113.5 50 111.5 50 105 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${clipId})`}>
          <path
            d="M 88 32 L 104 32 L 104 116 L 94.5 116 L 94.5 64 C 94.5 49 92.8 39 88 32 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M 50 61 C 50 42 61 34 76 34 C 91 34 102 42 102 61 L 102 105 C 102 111.5 97.5 113.5 93.5 113.5 C 89.5 113.5 87.5 108 84.7 108 C 81.9 108 80 113.5 76 113.5 C 72 113.5 70.1 108 67.3 108 C 64.5 108 62.5 113.5 58.5 113.5 C 54.5 113.5 50 111.5 50 105 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g>
          <path
            d="M 62.5 56.5 Q 66.8 53.6 71.2 55.5"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 81.5 58.4 Q 85.4 56.2 89.2 58.6"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <g className="get-eyes-flinch">
            <circle
              cx="67.5"
              cy="64"
              r="4.5"
              fill="var(--g-body)"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
            />
            <circle
              cx="85"
              cy="65"
              r="3.1"
              fill="var(--g-body)"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
            />
            <g className="get-pupils">
              <circle cx="67.5" cy="64" r="1.45" fill="var(--g-stroke)" />
              <circle cx="85" cy="65" r="1.15" fill="var(--g-stroke)" />
            </g>
          </g>
          <ellipse
            cx="76.6"
            cy="73.6"
            rx="2.2"
            ry="2.7"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
          />
        </g>

        <g className="get-plug-rig">
          <rect
            x="104.5"
            y="79"
            width="6.5"
            height="6"
            rx="1.4"
            fill="var(--g-plug)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line
            x1="107.6"
            y1="79.5"
            x2="107.6"
            y2="84.5"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            opacity="0.6"
          />
          <rect
            x="125"
            y="78"
            width="8.5"
            height="2.6"
            rx="1"
            fill="var(--g-metal)"
            stroke="var(--g-stroke)"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <rect
            x="125"
            y="83.4"
            width="8.5"
            height="2.6"
            rx="1"
            fill="var(--g-metal)"
            stroke="var(--g-stroke)"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <rect
            x="110.5"
            y="75"
            width="14.5"
            height="14"
            rx="3"
            fill="var(--g-plug)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <line
            x1="120.5"
            y1="78.2"
            x2="120.5"
            y2="85.8"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d="M 106.5 78.2 L 114.2 78.2 C 116.4 78.2 117.5 79.8 117.5 82 C 117.5 84.2 116.4 85.8 114.2 85.8 L 106.5 85.8 C 104.6 85.8 103.8 84.2 103.8 82 C 103.8 79.8 104.6 78.2 106.5 78.2 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="112"
            y1="80.7"
            x2="116.4"
            y2="80.7"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.6"
          />
          <line
            x1="112"
            y1="83.3"
            x2="116.4"
            y2="83.3"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
      </g>

      <g>
        <circle
          className="get-spark-ring"
          cx="143.5"
          cy="81.5"
          r="7.5"
          fill="none"
          stroke="var(--g-spark)"
          strokeWidth="1.25"
        />
        <path
          className="get-spark-bolt"
          d="M 145.6 72.5 L 141.4 80.5 L 145.8 80.5 L 141.6 90.5"
          fill="none"
          stroke="var(--g-spark)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="get-spark-ticks" stroke="var(--g-spark)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="148.5" y1="74.5" x2="151.2" y2="71.8" />
          <line x1="139" y1="87.2" x2="136.3" y2="89.9" />
          <line x1="139.2" y1="75.8" x2="136.8" y2="73.4" />
        </g>
      </g>
    </svg>
  )
}

export default GhostErrorTripped
