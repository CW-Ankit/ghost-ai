import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostEmptySharedProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  /** Trigger the snappy 0.75s double-check animation burst. */
  checking?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-void': '#09090b',
    '--g-metal': '#3f3f46',
    '--g-flag': '#a1a1aa',
    '--g-shadow': 'rgba(0, 0, 0, 0.48)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-dust': '#71717a',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-void': '#27272a',
    '--g-metal': '#e4e4e7',
    '--g-flag': '#52525b',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
    '--g-dust': '#a1a1aa',
  },
}

const SVG_STYLES = `
  .ghost-shared-svg.paused * { animation-play-state: paused !important; }
  .ghost-shared-svg .ghost-rig {
    transform-box: view-box;
    transform-origin: 64px 96px;
    animation: shared-ghost-lean calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .ghost-hand {
    transform-box: view-box;
    transform-origin: 87px 86px;
    animation: shared-hand-lift calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .ghost-eyes-gaze {
    animation: shared-eyes-gaze calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .ghost-eyes-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: shared-eyes-blink calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .ghost-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: shared-ghost-shadow calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .mailbox-rig {
    transform-box: view-box;
    transform-origin: 140px 76px;
    animation: shared-mailbox-float calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .mailbox-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: shared-mailbox-shadow calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .mailbox-door {
    transform-box: view-box;
    transform-origin: 114px 94px;
    animation: shared-door-creak calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .door-creak-ticks {
    transform-box: fill-box;
    transform-origin: top right;
    opacity: 0;
    animation: shared-door-ticks calc(4.2s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-shared-svg .mailbox-flag {
    transform-box: view-box;
    transform-origin: 144px 78px;
    animation: shared-flag-twitch calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .ghost-shared-svg .empty-puff-1 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: shared-puff-drift-1 calc(4.2s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-shared-svg .empty-puff-2 {
    transform-box: fill-box; transform-origin: center; opacity: 0;
    animation: shared-puff-drift-2 calc(4.2s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-shared-svg .empty-wisp {
    transform-box: fill-box; transform-origin: bottom right; opacity: 0;
    animation: shared-wisp-drift calc(4.2s / var(--speed, 1)) ease-out infinite;
  }
  .ghost-shared-svg .check-extra-puff {
    transform-box: fill-box; transform-origin: center; opacity: 0;
  }

  @keyframes shared-ghost-lean {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    20% { transform: translate(0.4px, -3.4px) rotate(0.6deg); }
    44% { transform: translate(4px, -1.6px) rotate(4.5deg); }
    58% { transform: translate(4.2px, -2.6px) rotate(4.8deg); }
    80% { transform: translate(-0.2px, -3.2px) rotate(-0.4deg); }
  }
  @keyframes shared-hand-lift {
    0%, 24%, 78%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    44%, 58% { transform: translate(2.6px, -2.8px) rotate(-13deg); }
  }
  @keyframes shared-eyes-gaze {
    0%, 18%, 100% { transform: translate(0px, 0px); }
    40%, 60% { transform: translate(2.3px, -0.3px); }
    74%, 86% { transform: translate(-0.7px, 0.2px); }
  }
  @keyframes shared-eyes-blink {
    0%, 74%, 80%, 100% { transform: scaleY(1); }
    77% { transform: scaleY(0.1); }
  }
  @keyframes shared-ghost-shadow {
    0%, 100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    20% { transform: translateX(0.4px) scaleX(0.86); opacity: 0.65; }
    44%, 58% { transform: translateX(4px) scaleX(0.92); opacity: 0.78; }
    80% { transform: translateX(-0.2px) scaleX(0.87); opacity: 0.68; }
  }
  @keyframes shared-mailbox-float {
    0%, 100% { transform: translateY(-2.4px) rotate(0deg); }
    26% { transform: translateY(1px) rotate(-0.7deg); }
    52% { transform: translateY(-3.2px) rotate(0.6deg); }
    76% { transform: translateY(0.8px) rotate(-0.3deg); }
  }
  @keyframes shared-mailbox-shadow {
    0%, 100% { transform: scaleX(0.88); opacity: 0.68; }
    26% { transform: scaleX(1.02); opacity: 0.92; }
    52% { transform: scaleX(0.84); opacity: 0.62; }
    76% { transform: scaleX(1); opacity: 0.88; }
  }
  @keyframes shared-door-creak {
    0%, 34%, 72%, 100% { transform: rotate(0deg); }
    44% { transform: rotate(7deg); }
    54% { transform: rotate(-2deg); }
    63% { transform: rotate(1.8deg); }
  }
  @keyframes shared-door-ticks {
    0%, 40% { opacity: 0; transform: translate(1.5px, -1.5px) scale(0.75); }
    45% { opacity: 0.9; transform: translate(-0.4px, 0.4px) scale(1); }
    57%, 100% { opacity: 0; transform: translate(-2px, 2px) scale(0.88); }
  }
  @keyframes shared-flag-twitch {
    0%, 38%, 68%, 100% { transform: rotate(0deg); }
    46% { transform: rotate(-16deg); }
    53% { transform: rotate(-11deg); }
    61% { transform: rotate(2.5deg); }
  }
  @keyframes shared-puff-drift-1 {
    0%, 35% { opacity: 0; transform: translate(0px, 0px) scale(0.5); }
    45% { opacity: 0.85; transform: translate(-7px, -4px) scale(1); }
    69%, 100% { opacity: 0; transform: translate(-18px, -15px) scale(1.22); }
  }
  @keyframes shared-puff-drift-2 {
    0%, 42% { opacity: 0; transform: translate(0px, 0px) scale(0.45); }
    52% { opacity: 0.72; transform: translate(-6px, -2px) scale(0.95); }
    75%, 100% { opacity: 0; transform: translate(-16px, -10px) scale(1.15); }
  }
  @keyframes shared-wisp-drift {
    0%, 38% { opacity: 0; transform: translate(2px, 2px) scale(0.75); }
    49% { opacity: 0.78; transform: translate(-5px, -3px) scale(1); }
    72%, 100% { opacity: 0; transform: translate(-15px, -12px) scale(1.1); }
  }

  .ghost-shared-svg.is-checking .ghost-rig {
    animation: check-ghost-double 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ghost-shared-svg.is-checking .ghost-hand {
    animation: check-hand-reach 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ghost-shared-svg.is-checking .mailbox-rig {
    animation: check-mailbox-rattle 0.75s ease-out forwards !important;
  }
  .ghost-shared-svg.is-checking .mailbox-door {
    animation: check-door-swing 0.75s ease-out forwards !important;
  }
  .ghost-shared-svg.is-checking .mailbox-flag {
    animation: check-flag-flick 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .ghost-shared-svg.is-checking .door-creak-ticks {
    animation: check-ticks-pop 0.65s ease-out forwards !important;
  }
  .ghost-shared-svg.is-checking .check-extra-puff {
    animation: check-puff-pop 0.72s ease-out forwards !important;
  }
  @keyframes check-ghost-double {
    0% { transform: translate(0px, 0px) rotate(0deg); }
    24% { transform: translate(6px, -1.8px) rotate(6.8deg); }
    46% { transform: translate(3.2px, -2.5px) rotate(3.2deg); }
    66% { transform: translate(5.5px, -1.5px) rotate(5.8deg); }
    100% { transform: translate(0px, 0px) rotate(0deg); }
  }
  @keyframes check-hand-reach {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    28%, 64% { transform: translate(3.5px, -3.5px) rotate(-18deg); }
  }
  @keyframes check-mailbox-rattle {
    0%, 100% { transform: translateY(-2px) rotate(0deg); }
    18% { transform: translateY(-3.5px) rotate(-3.4deg); }
    38% { transform: translateY(-1px) rotate(2.8deg); }
    58% { transform: translateY(-2.8px) rotate(-1.8deg); }
    78% { transform: translateY(-1.8px) rotate(0.9deg); }
  }
  @keyframes check-door-swing {
    0%, 100% { transform: rotate(0deg); }
    22% { transform: rotate(12deg); }
    46% { transform: rotate(-4deg); }
    70% { transform: rotate(3.5deg); }
  }
  @keyframes check-flag-flick {
    0% { transform: rotate(0deg); }
    28% { transform: rotate(-42deg); }
    54% { transform: rotate(-28deg); }
    78% { transform: rotate(5deg); }
    100% { transform: rotate(0deg); }
  }
  @keyframes check-ticks-pop {
    0% { opacity: 0; transform: translate(1.5px, -1.5px) scale(0.7); }
    24% { opacity: 1; transform: translate(-0.8px, 0.8px) scale(1.08); }
    75%, 100% { opacity: 0; transform: translate(-2.6px, 2.6px) scale(0.9); }
  }
  @keyframes check-puff-pop {
    0% { opacity: 0; transform: translate(0px, 0px) scale(0.4); }
    26% { opacity: 0.92; transform: translate(-9px, -6px) scale(1.1); }
    100% { opacity: 0; transform: translate(-22px, -18px) scale(1.3); }
  }
  @media (prefers-reduced-motion: reduce) {
    .ghost-shared-svg *,
    .ghost-shared-svg.is-checking * { animation: none !important; }
    .ghost-shared-svg .empty-puff-1,
    .ghost-shared-svg .empty-wisp { opacity: 0.55; }
  }
`

export function GhostEmptyShared({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  checking = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost AI peering into an empty floating mailbox',
}: GhostEmptySharedProps) {
  const uid = useId()
  const ghostClipId = `${uid}-ghost`
  const roofClipId = `${uid}-roof`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = [
    'ghost-shared-svg',
    paused ? 'paused' : '',
    checking ? 'is-checking' : '',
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
          <path d="M 40 66 C 40 48 51 42 65 42 C 79 42 90 48 90 66 L 90 108 C 90 114 86 116 82 116 C 78 116 76 111 73.5 111 C 71 111 69 116 65 116 C 61 116 59 111 56.5 111 C 54 111 52 116 48 116 C 44 116 40 114 40 108 Z" />
        </clipPath>
        <clipPath id={roofClipId}>
          <path d="M 122.5 54 L 154.5 54 C 162.5 54 167 60.5 167 70 L 167 91.8 C 167 93 166 94 164.8 94 L 122.5 94 Z" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="28"
          y1="134"
          x2="172"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <ellipse className="ghost-shadow" cx="68" cy="134" rx="22" ry="3.1" fill="var(--g-shadow)" />
        <ellipse
          className="mailbox-shadow"
          cx="140"
          cy="134"
          rx="18"
          ry="2.6"
          fill="var(--g-shadow)"
        />
      </g>

      <g className="mailbox-rig">
        <path
          d="M 137 94 L 149 94 L 147.2 98.4 C 146.9 99.1 146.2 99.5 145.4 99.5 L 140.6 99.5 C 139.8 99.5 139.1 99.1 138.8 98.4 Z"
          fill="var(--g-metal)"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M 122.5 54 L 154.5 54 C 162.5 54 167 60.5 167 70 L 167 91.8 C 167 93 166 94 164.8 94 L 122.5 94 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${roofClipId})`}>
          <rect x="120" y="53" width="50" height="10.5" fill="var(--g-shade)" />
        </g>
        <path
          d="M 122.5 54 L 154.5 54 C 162.5 54 167 60.5 167 70 L 167 91.8 C 167 93 166 94 164.8 94 L 122.5 94 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 114 94 L 114 70 C 114 60 117.7 54 122.5 54 C 127.3 54 131 60 131 70 L 131 94 Z"
          fill="var(--g-void)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 122.5 57.5 C 125.2 60 126.8 64.8 126.8 70.5 L 126.8 92.2"
          fill="none"
          stroke="var(--g-metal)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.65"
        />

        <g>
          <circle
            className="empty-puff-1"
            cx="117"
            cy="72"
            r="2.2"
            fill="none"
            stroke="var(--g-dust)"
            strokeWidth="1.4"
          />
          <circle className="empty-puff-2" cx="115.5" cy="80.5" r="1.5" fill="var(--g-dust)" />
          <path
            className="empty-wisp"
            d="M 118 76 C 112.5 75.2 108.5 72.2 107 68.8 C 106 66.5 108.2 65 109.8 66.4"
            fill="none"
            stroke="var(--g-dust)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle
            className="check-extra-puff"
            cx="116"
            cy="75"
            r="2.4"
            fill="none"
            stroke="var(--g-dust)"
            strokeWidth="1.4"
          />
        </g>

        <g className="mailbox-door">
          <path
            d="M 114 94 L 101.2 110.2 C 100.4 111.2 100.6 112.6 101.6 113.4 L 103.5 114.8 C 104.5 115.5 105.9 115.3 106.6 114.2 L 117.4 96.4 Z"
            fill="var(--g-metal)"
            stroke="var(--g-stroke)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="101.5"
            y1="110.8"
            x2="99"
            y2="108.8"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        <circle
          cx="114.2"
          cy="94"
          r="1.9"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.4"
        />

        <g className="door-creak-ticks">
          <line
            x1="97"
            y1="112.5"
            x2="93.2"
            y2="115"
            stroke="var(--g-dust)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="100.2"
            y1="117.8"
            x2="97.4"
            y2="121.4"
            stroke="var(--g-dust)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        <g className="mailbox-flag">
          <line
            x1="144"
            y1="78"
            x2="160.5"
            y2="81.6"
            stroke="var(--g-stroke)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M 155 80.4 L 160.8 81.7 L 162.1 76 L 156.3 74.7 Z"
            fill="var(--g-flag)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle
            cx="144"
            cy="78"
            r="2.4"
            fill="var(--g-metal)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
          />
        </g>
      </g>

      <g className="ghost-rig">
        <path
          d="M 40 66 C 40 48 51 42 65 42 C 79 42 90 48 90 66 L 90 108 C 90 114 86 116 82 116 C 78 116 76 111 73.5 111 C 71 111 69 116 65 116 C 61 116 59 111 56.5 111 C 54 111 52 116 48 116 C 44 116 40 114 40 108 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${ghostClipId})`}>
          <path
            d="M 38 40 L 53.5 40 C 48 49 46.8 61 46.8 75 L 46.8 118 L 38 118 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M 40 66 C 40 48 51 42 65 42 C 79 42 90 48 90 66 L 90 108 C 90 114 86 116 82 116 C 78 116 76 111 73.5 111 C 71 111 69 116 65 116 C 61 116 59 111 56.5 111 C 54 111 52 116 48 116 C 44 116 40 114 40 108 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="ghost-eyes-gaze">
          <g className="ghost-eyes-blink">
            <rect x="61.5" y="68" width="3.6" height="5.6" rx="1.8" fill="var(--g-stroke)" />
            <rect x="74.5" y="68" width="3.6" height="5.6" rx="1.8" fill="var(--g-stroke)" />
          </g>
        </g>
        <g className="ghost-hand">
          <ellipse
            cx="90.5"
            cy="86"
            rx="4.5"
            ry="3.3"
            transform="rotate(-16 90.5 86)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>
    </svg>
  )
}
