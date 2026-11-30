import React from 'react'

export interface GhostEmptyStateProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  width?: number
  /** Playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  /** Color palette preset. */
  theme?: 'dark' | 'light'
  className?: string
}

const PALETTES = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-handle': '#a1a1aa',
    '--g-ferrule': '#52525b',
    '--g-bristle': '#3f3f46',
    '--g-bristle-line': '#a1a1aa',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-dust': '#71717a',
    '--g-speck': '#a1a1aa',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-handle': '#3f3f46',
    '--g-ferrule': '#d4d4d8',
    '--g-bristle': '#e4e4e7',
    '--g-bristle-line': '#52525b',
    '--g-shadow': 'rgba(24, 24, 27, 0.09)',
    '--g-floor': 'rgba(24, 24, 27, 0.16)',
    '--g-dust': '#a1a1aa',
    '--g-speck': '#71717a',
  },
} as const

const SVG_STYLES = `
  .ghost-empty-svg.paused * { animation-play-state: paused !important; }
  .ghost-empty-svg .ghost-body-rig {
    transform-box: view-box;
    transform-origin: 88px 82px;
    animation: ghost-hover calc(2.8s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .ghost-hem-wave {
    transform-box: view-box;
    transform-origin: 88px 98px;
    animation: ghost-hem calc(2.8s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .ghost-eyes-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: ghost-blink calc(4.4s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .ghost-eyes-look {
    animation: ghost-look calc(2.8s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .broom-rig {
    transform-box: view-box;
    transform-origin: 104px 72px;
    animation: broom-sweep calc(2.8s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .ghost-ground-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: shadow-pulse calc(2.8s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-empty-svg .dust-1 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-1 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.42s / var(--speed, 1));
  }
  .ghost-empty-svg .dust-2 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-2 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.62s / var(--speed, 1));
  }
  .ghost-empty-svg .dust-3 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-3 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.82s / var(--speed, 1));
  }
  .ghost-empty-svg .dust-4 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-2 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.95s / var(--speed, 1));
  }
  .ghost-empty-svg .speck-square {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-1 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.5s / var(--speed, 1));
  }
  .ghost-empty-svg .speck-dot {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: dust-puff-3 calc(2.8s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(0.72s / var(--speed, 1));
  }
  @keyframes ghost-hover {
    0%, 100% { transform: translate(1.5px, 0px) rotate(1.8deg); }
    25% { transform: translate(0px, -3.5px) rotate(0deg); }
    50% { transform: translate(-2.5px, -0.8px) rotate(-2.2deg); }
    75% { transform: translate(0px, -3.8px) rotate(0.4deg); }
  }
  @keyframes ghost-hem {
    0%, 100% { transform: translateX(0.8px) scaleY(1); }
    50% { transform: translateX(-1.2px) scaleY(1.04); }
  }
  @keyframes ghost-blink {
    0%, 44%, 49%, 100% { transform: scaleY(1); }
    46.5% { transform: scaleY(0.1); }
  }
  @keyframes ghost-look {
    0%, 100% { transform: translate(1.4px, 0px); }
    50% { transform: translate(-1.8px, 0.5px); }
  }
  @keyframes broom-sweep {
    0%, 100% { transform: translate(1.2px, -0.5px) rotate(-13deg); }
    25% { transform: translate(0px, -2.5px) rotate(4deg); }
    50% { transform: translate(-2px, -0.5px) rotate(22deg); }
    75% { transform: translate(0px, -2.8px) rotate(2deg); }
  }
  @keyframes shadow-pulse {
    0%, 100% { transform: translateX(1.5px) scaleX(1); opacity: 0.9; }
    25% { transform: translateX(0px) scaleX(0.86); opacity: 0.65; }
    50% { transform: translateX(-2.5px) scaleX(0.95); opacity: 0.85; }
    75% { transform: translateX(0px) scaleX(0.84); opacity: 0.62; }
  }
  @keyframes dust-puff-1 {
    0% { opacity: 0; transform: translate(0px, 0px) scale(0.45) rotate(0deg); }
    16% { opacity: 0.85; transform: translate(-9px, -3px) scale(1) rotate(-28deg); }
    52%, 100% { opacity: 0; transform: translate(-28px, -10px) scale(1.25) rotate(-85deg); }
  }
  @keyframes dust-puff-2 {
    0% { opacity: 0; transform: translate(0px, 0px) scale(0.4); }
    18% { opacity: 0.72; transform: translate(-11px, -5px) scale(0.95); }
    50%, 100% { opacity: 0; transform: translate(-32px, -15px) scale(1.3); }
  }
  @keyframes dust-puff-3 {
    0% { opacity: 0; transform: translate(0px, 0px) scale(0.5); }
    16% { opacity: 0.78; transform: translate(-7px, -2px) scale(1); }
    48%, 100% { opacity: 0; transform: translate(-22px, -7px) scale(0.7); }
  }
  @media (prefers-reduced-motion: reduce) {
    .ghost-empty-svg * { animation: none !important; }
    .ghost-empty-svg .dust-1, .ghost-empty-svg .speck-square { opacity: 0.55; }
  }
`

export function GhostEmptyState({
  width = 160,
  speed = 1,
  paused = false,
  theme = 'dark',
  className = '',
}: GhostEmptyStateProps) {
  const height = Math.round(width * 0.75)
  const style = {
    ...PALETTES[theme],
    '--speed': speed,
  } as React.CSSProperties

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 150"
      width={width}
      height={height}
      role="img"
      aria-label="Ghost AI sweeping empty workspace"
      style={style}
      className={`ghost-empty-svg ${paused ? 'paused ' : ''}${className}`.trim()}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id="ghost-silhouette-clip">
          <path d="M64 58 C64 40 74.5 32 88 32 C101.5 32 112 40 112 58 L112 96 C112 103 108 105 104 105 C100 105 98 100 96 100 C94 100 92 105 88 105 C84 105 82 100 80 100 C78 100 76 105 72 105 C68 105 64 103 64 96 Z" />
        </clipPath>
      </defs>
      <g>
        <ellipse
          className="ghost-ground-shadow"
          cx="88"
          cy="128"
          rx="22"
          ry="3.5"
          fill="var(--g-shadow)"
        />
        <line
          x1="94"
          y1="128.5"
          x2="140"
          y2="128.5"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
      <g>
        <circle className="dust-1" cx="111" cy="125" r="2.6" fill="var(--g-dust)" />
        <circle className="dust-2" cx="105" cy="126.5" r="1.9" fill="var(--g-dust)" />
        <circle className="dust-3" cx="115" cy="123.5" r="1.5" fill="var(--g-dust)" />
        <circle className="dust-4" cx="100" cy="125" r="1.3" fill="var(--g-dust)" />
        <rect
          className="speck-square"
          x="107"
          y="122.5"
          width="3"
          height="3"
          rx="0.5"
          fill="none"
          stroke="var(--g-speck)"
          strokeWidth="1.15"
        />
        <circle className="speck-dot" cx="113" cy="126.5" r="1.5" fill="var(--g-speck)" />
      </g>
      <g className="ghost-body-rig">
        <path
          d="M64 58 C64 40 74.5 32 88 32 C101.5 32 112 40 112 58 L112 96 C112 103 108 105 104 105 C100 105 98 100 96 100 C94 100 92 105 88 105 C84 105 82 100 80 100 C78 100 76 105 72 105 C68 105 64 103 64 96 Z"
          fill="var(--g-body)"
        />
        <g clipPath="url(#ghost-silhouette-clip)">
          <path
            className="ghost-hem-wave"
            d="M60 91 Q74 96 88 92 Q102 88 116 93 L116 110 L60 110 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M64 58 C64 40 74.5 32 88 32 C101.5 32 112 40 112 58 L112 96 C112 103 108 105 104 105 C100 105 98 100 96 100 C94 100 92 105 88 105 C84 105 82 100 80 100 C78 100 76 105 72 105 C68 105 64 103 64 96 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="ghost-eyes-look">
          <g className="ghost-eyes-blink">
            <rect x="83" y="59.5" width="3.5" height="5.5" rx="1.75" fill="var(--g-stroke)" />
            <rect x="96.5" y="59.5" width="3.5" height="5.5" rx="1.75" fill="var(--g-stroke)" />
          </g>
        </g>
      </g>
      <g className="broom-rig">
        <ellipse
          cx="103"
          cy="72"
          rx="4.2"
          ry="3.3"
          transform="rotate(-18 103 72)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.6"
        />
        <line
          x1="98"
          y1="55"
          x2="117"
          y2="108"
          stroke="var(--g-handle)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M111.5 110.2 L122.5 106.2 L134.5 121.5 L112 129.5 Z"
          fill="var(--g-bristle)"
          stroke="var(--g-stroke)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="114.5"
          y1="111"
          x2="117.5"
          y2="127"
          stroke="var(--g-bristle-line)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <line
          x1="117.3"
          y1="110"
          x2="123"
          y2="125"
          stroke="var(--g-bristle-line)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <line
          x1="120.2"
          y1="108.8"
          x2="128.5"
          y2="123"
          stroke="var(--g-bristle-line)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <rect
          x="110"
          y="105.8"
          width="14"
          height="4.4"
          rx="1.8"
          transform="rotate(-19.7 117 108)"
          fill="var(--g-ferrule)"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <ellipse
          cx="109.5"
          cy="87"
          rx="4.4"
          ry="3.3"
          transform="rotate(14 109.5 87)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.6"
        />
      </g>
      ````
    </svg>
  )
}
;``
