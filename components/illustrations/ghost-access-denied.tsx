import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostAccessDeniedProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Padlock status LED mode: semantic red or pure monochrome. */
  accent?: 'red' | 'mono'
  /** Animation speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  className?: string
  style?: React.CSSProperties
}

const PALETTES = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-lock-body': '#18181b',
    '--g-lock-shackle': '#a1a1aa',
    '--g-lock-detail': '#71717a',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-tick': '#71717a',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-lock-body': '#f4f4f5',
    '--g-lock-shackle': '#52525b',
    '--g-lock-detail': '#a1a1aa',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
    '--g-tick': '#a1a1aa',
  },
} as const

const ACCENTS = {
  dark: { red: '#ef4444', mono: '#a1a1aa' },
  light: { red: '#ef4444', mono: '#52525b' },
} as const

const SVG_STYLES = `
  .ghost-denied-svg.paused * { animation-play-state: paused !important; }
  .ghost-denied-svg .ghost-hover-rig {
    animation: denied-hover calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .ghost-ground-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: denied-shadow calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .ghost-eyes-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: denied-blink calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .ghost-face-rig {
    animation: denied-face-nope calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .ghost-hand-left {
    transform-box: view-box;
    transform-origin: 59px 80px;
    animation: denied-halt-hand calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .lock-shackle {
    animation: denied-shackle-tug calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .lock-rattle-rig {
    transform-box: view-box;
    transform-origin: 131px 88px;
    animation: denied-lock-rattle calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .lock-led-dot {
    fill: var(--g-lock-detail);
    opacity: 0.5;
    animation: denied-led-pulse calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-denied-svg .lock-led-ring {
    transform-box: fill-box;
    transform-origin: center;
    opacity: 0;
    animation: denied-led-ring calc(3.6s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-denied-svg .rattle-ticks-left {
    transform-box: fill-box;
    transform-origin: bottom right;
    opacity: 0;
    animation: denied-ticks-left calc(3.6s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-denied-svg .rattle-ticks-right {
    transform-box: fill-box;
    transform-origin: center left;
    opacity: 0;
    animation: denied-ticks-right calc(3.6s / var(--speed, 1)) ease-out infinite;
  }
  @keyframes denied-hover {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-4px); }
  }
  @keyframes denied-shadow {
    0%, 100% { transform: scaleX(1); opacity: 0.9; }
    50% { transform: scaleX(0.86); opacity: 0.62; }
  }
  @keyframes denied-blink {
    0%, 18%, 23%, 100% { transform: scaleY(1); }
    20.5% { transform: scaleY(0.12); }
  }
  @keyframes denied-face-nope {
    0%, 50%, 69%, 100% { transform: translateX(0px); }
    54% { transform: translateX(-1.5px); }
    58.5% { transform: translateX(1.5px); }
    63% { transform: translateX(-1px); }
    66.5% { transform: translateX(0.5px); }
  }
  @keyframes denied-halt-hand {
    0%, 46%, 72%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    53% { transform: translate(-2.2px, -1px) rotate(-6.5deg); }
    62% { transform: translate(-1.8px, -0.8px) rotate(-5deg); }
  }
  @keyframes denied-shackle-tug {
    0%, 44%, 52.5%, 100% { transform: translateY(0px); }
    48% { transform: translateY(-2.2px); }
    51% { transform: translateY(0.35px); }
  }
  @keyframes denied-lock-rattle {
    0%, 50.5%, 69%, 100% { transform: translateX(0px) rotate(0deg); }
    53.5% { transform: translateX(-3px) rotate(-4.2deg); }
    56.5% { transform: translateX(2.8px) rotate(3.8deg); }
    59.5% { transform: translateX(-2px) rotate(-2.6deg); }
    62.5% { transform: translateX(1.4px) rotate(1.8deg); }
    65.5% { transform: translateX(-0.7px) rotate(-0.8deg); }
  }
  @keyframes denied-led-pulse {
    0%, 49%, 74%, 100% { fill: var(--g-lock-detail); opacity: 0.5; }
    52%, 67% { fill: var(--g-accent); opacity: 1; }
  }
  @keyframes denied-led-ring {
    0%, 50% { opacity: 0; transform: scale(0.9); }
    53% { opacity: 0.85; transform: scale(1.25); }
    67%, 100% { opacity: 0; transform: scale(2.8); }
  }
  @keyframes denied-ticks-left {
    0%, 50.5% { opacity: 0; transform: translate(1.5px, 1.5px) scale(0.7); }
    54% { opacity: 0.95; transform: translate(-0.5px, -0.5px) scale(1); }
    66%, 100% { opacity: 0; transform: translate(-2px, -2px) scale(0.9); }
  }
  @keyframes denied-ticks-right {
    0%, 51.5% { opacity: 0; transform: translate(-1.5px, 0px) scale(0.7); }
    55% { opacity: 0.95; transform: translate(0.5px, 0px) scale(1); }
    67%, 100% { opacity: 0; transform: translate(2.2px, 0px) scale(0.9); }
  }
  @media (prefers-reduced-motion: reduce) {
    .ghost-denied-svg * { animation: none !important; }
    .ghost-denied-svg .lock-led-dot { fill: var(--g-accent); opacity: 0.9; }
    .ghost-denied-svg .rattle-ticks-left,
    .ghost-denied-svg .rattle-ticks-right { opacity: 0.45; }
  }
`

export function GhostAccessDenied({
  size = 160,
  theme = 'dark',
  accent = 'red',
  speed = 1,
  paused = false,
  className = '',
  style,
}: GhostAccessDeniedProps) {
  const clipId = useId()
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    ...PALETTES[theme],
    '--g-accent': ACCENTS[theme][accent],
    '--speed': speed,
    ...style,
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 150"
      width={size}
      height={height}
      role="img"
      aria-label="Ghost AI access denied illustration"
      style={svgStyle}
      className={`ghost-denied-svg ${paused ? 'paused ' : ''}${className}`.trim()}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id={clipId}>
          <path d="M 60 56 C 60 36 71 28 86 28 C 101 28 112 36 112 56 L 112 104 C 112 110.5 107.5 112.5 103.5 112.5 C 99.5 112.5 97.5 107 94.7 107 C 91.9 107 90 112.5 86 112.5 C 82 112.5 80.1 107 77.3 107 C 74.5 107 72.5 112.5 68.5 112.5 C 64.5 112.5 60 110.5 60 104 Z" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="44"
          y1="130"
          x2="156"
          y2="130"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <ellipse
          className="ghost-ground-shadow"
          cx="86"
          cy="129.5"
          rx="25"
          ry="3.4"
          fill="var(--g-shadow)"
        />
        <ellipse
          className="ghost-ground-shadow"
          cx="131"
          cy="129.5"
          rx="11"
          ry="2"
          fill="var(--g-shadow)"
          opacity="0.6"
        />
      </g>

      <g className="ghost-hover-rig">
        <g className="ghost-hand-left">
          <path
            d="M 59 84 C 53.5 84.4 48.2 81.8 47.4 76.8 C 46.8 73.2 49.3 70.4 52.3 70.4 C 54.5 70.4 55.8 72.1 56.1 74.2 C 57.7 73.6 59.6 74.8 59.6 77.4 C 59.6 80.4 59.4 82.6 59 84 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        <g>
          <path
            d="M 60 56 C 60 36 71 28 86 28 C 101 28 112 36 112 56 L 112 104 C 112 110.5 107.5 112.5 103.5 112.5 C 99.5 112.5 97.5 107 94.7 107 C 91.9 107 90 112.5 86 112.5 C 82 112.5 80.1 107 77.3 107 C 74.5 107 72.5 112.5 68.5 112.5 C 64.5 112.5 60 110.5 60 104 Z"
            fill="var(--g-body)"
          />
          <g clipPath={`url(#${clipId})`}>
            <path
              d="M 58 26 L 74 26 C 68.5 35 67 48 67 62 L 67 115 L 58 115 Z"
              fill="var(--g-shade)"
            />
          </g>
          <path
            d="M 60 56 C 60 36 71 28 86 28 C 101 28 112 36 112 56 L 112 104 C 112 110.5 107.5 112.5 103.5 112.5 C 99.5 112.5 97.5 107 94.7 107 C 91.9 107 90 112.5 86 112.5 C 82 112.5 80.1 107 77.3 107 C 74.5 107 72.5 112.5 68.5 112.5 C 64.5 112.5 60 110.5 60 104 Z"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <g className="ghost-face-rig">
            <line
              x1="74.5"
              y1="54.2"
              x2="81.2"
              y2="56"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="97.5"
              y1="54.2"
              x2="90.8"
              y2="56"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <g className="ghost-eyes-blink">
              <rect x="76.5" y="59.2" width="3.8" height="5.8" rx="1.9" fill="var(--g-stroke)" />
              <rect x="91.7" y="59.2" width="3.8" height="5.8" rx="1.9" fill="var(--g-stroke)" />
            </g>
            <path
              d="M 83 71.5 Q 86 70.1 89 71.5"
              fill="none"
              stroke="var(--g-stroke)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        </g>

        <g className="lock-rattle-rig">
          <g className="lock-shackle">
            <path
              d="M 123 79 L 123 68 A 8 8 0 0 1 139 68 L 139 79"
              fill="none"
              stroke="var(--g-lock-shackle)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <rect
            x="116"
            y="77"
            width="30"
            height="26"
            rx="5"
            fill="var(--g-lock-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="131" cy="87.5" r="2.6" fill="var(--g-lock-detail)" />
          <rect x="129.8" y="88.6" width="2.4" height="6.8" rx="1.2" fill="var(--g-lock-detail)" />
          <circle
            className="lock-led-ring"
            cx="140.5"
            cy="82.5"
            r="2.2"
            fill="none"
            stroke="var(--g-accent)"
            strokeWidth="1.25"
          />
          <circle className="lock-led-dot" cx="140.5" cy="82.5" r="2.1" />
          <ellipse
            cx="114.5"
            cy="89.5"
            rx="4.5"
            ry="3.5"
            transform="rotate(-10 114.5 89.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>

        <g className="rattle-ticks-left">
          <line
            x1="118"
            y1="62"
            x2="114.2"
            y2="58.5"
            stroke="var(--g-tick)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="116.2"
            y1="67"
            x2="111.6"
            y2="66"
            stroke="var(--g-tick)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
        <g className="rattle-ticks-right">
          <line
            x1="150.2"
            y1="77.5"
            x2="154.8"
            y2="75.5"
            stroke="var(--g-tick)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="150.6"
            y1="84.2"
            x2="155.6"
            y2="85.4"
            stroke="var(--g-tick)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  )
}
