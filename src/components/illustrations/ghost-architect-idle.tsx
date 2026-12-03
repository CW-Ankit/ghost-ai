import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostArchitectIdleProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  /** Trigger the 0.85s interactive node pulse & mini-grid burst. */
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
    '--g-lens': 'rgba(24, 24, 27, 0.62)',
    '--g-node-fill': '#18181b',
    '--g-node-core': '#fafafa',
    '--g-ring': 'rgba(244, 244, 245, 0.45)',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-floor': 'rgba(255, 255, 255, 0.14)',
    '--g-muted': '#71717a',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-lens': 'rgba(255, 255, 255, 0.72)',
    '--g-node-fill': '#ffffff',
    '--g-node-core': '#18181b',
    '--g-ring': 'rgba(24, 24, 27, 0.35)',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-floor': 'rgba(24, 24, 27, 0.14)',
    '--g-muted': '#a1a1aa',
  },
}

const SVG_STYLES = `
  .gai-svg.is-paused * { animation-play-state: paused !important; }
  .gai-svg .gai-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gai-shadow-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-node-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gai-node-shadow-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-ghost {
    transform-box: view-box;
    transform-origin: 86px 76px;
    animation: gai-ghost-bob calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-eye-track {
    animation: gai-eye-track-loop calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-eye {
    transform-box: fill-box;
    transform-origin: center;
    animation: gai-eye-blink calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-glint {
    animation: gai-glasses-glint calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-hand {
    transform-box: view-box;
    transform-origin: 117px 86px;
    animation: gai-hand-cup calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-node {
    transform-box: view-box;
    transform-origin: 138px 63px;
    animation: gai-node-float calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-node-diamond {
    transform-box: view-box;
    transform-origin: 138px 63px;
    animation: gai-diamond-breathe calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-brackets {
    transform-box: view-box;
    transform-origin: 138px 63px;
    animation: gai-brackets-breathe calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-ring-1 {
    transform-box: view-box;
    transform-origin: 138px 63px;
    opacity: 0;
    animation: gai-ring-pulse calc(4s / var(--speed, 1)) ease-out infinite;
  }
  .gai-svg .gai-ring-2 {
    transform-box: view-box;
    transform-origin: 138px 63px;
    opacity: 0;
    animation: gai-ring-pulse calc(4s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(2s / var(--speed, 1));
  }
  .gai-svg .gai-sat-1 {
    transform-box: view-box;
    transform-origin: 138px 63px;
    animation: gai-sat-1-float calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-sat-2 {
    transform-box: view-box;
    transform-origin: 138px 63px;
    animation: gai-sat-2-float calc(4s / var(--speed, 1)) ease-in-out infinite;
  }
  .gai-svg .gai-sparkle {
    transform-box: fill-box;
    transform-origin: center;
    animation: gai-sparkle-pulse calc(4s / var(--speed, 1)) ease-in-out infinite;
  }

  @keyframes gai-ghost-bob {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-4.5px) rotate(0.9deg); }
  }
  @keyframes gai-shadow-bob {
    0%, 100% { transform: scaleX(1); opacity: 0.9; }
    50% { transform: scaleX(0.84); opacity: 0.58; }
  }
  @keyframes gai-node-shadow-bob {
    0%, 100% { transform: scaleX(0.9); opacity: 0.55; }
    50% { transform: scaleX(1.04); opacity: 0.82; }
  }
  @keyframes gai-eye-track-loop {
    0%, 100% { transform: translate(0.9px, -0.2px); }
    45%, 65% { transform: translate(1.8px, -0.4px); }
    85% { transform: translate(0.6px, 0px); }
  }
  @keyframes gai-eye-blink {
    0%, 74%, 80%, 100% { transform: scaleY(1); }
    77% { transform: scaleY(0.1); }
  }
  @keyframes gai-glasses-glint {
    0%, 18% { transform: translate(-11px, 0px); opacity: 0; }
    26% { opacity: 0.85; }
    38% { transform: translate(11px, 0px); opacity: 0; }
    100% { transform: translate(11px, 0px); opacity: 0; }
  }
  @keyframes gai-hand-cup {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-2.2px) rotate(-4deg); }
  }
  @keyframes gai-node-float {
    0%, 100% { transform: translateY(-2.2px); }
    50% { transform: translateY(2px); }
  }
  @keyframes gai-diamond-breathe {
    0%, 100% { transform: scale(1) rotate(0deg); }
    50% { transform: scale(1.045) rotate(3deg); }
  }
  @keyframes gai-brackets-breathe {
    0%, 100% { transform: scale(1); opacity: 0.72; }
    50% { transform: scale(1.06); opacity: 1; }
  }
  @keyframes gai-ring-pulse {
    0% { transform: scale(0.85); opacity: 0; }
    16% { opacity: 0.75; }
    72%, 100% { transform: scale(2.15); opacity: 0; }
  }
  @keyframes gai-sat-1-float {
    0%, 100% { transform: translate(0px, 0px); }
    50% { transform: translate(-1.8px, -2px); }
  }
  @keyframes gai-sat-2-float {
    0%, 100% { transform: translate(0px, 0px); }
    50% { transform: translate(1.8px, 1.8px); }
  }
  @keyframes gai-sparkle-pulse {
    0%, 100% { transform: scale(0.75) rotate(0deg); opacity: 0.45; }
    48% { transform: scale(1.12) rotate(12deg); opacity: 1; }
  }

  .gai-svg.is-active .gai-ghost {
    animation: gai-burst-ghost 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gai-svg.is-active .gai-shadow {
    animation: gai-burst-shadow 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gai-svg.is-active .gai-glint {
    animation: gai-burst-glint 0.65s ease-out forwards !important;
  }
  .gai-svg.is-active .gai-hand {
    animation: gai-burst-hand 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gai-svg.is-active .gai-node-diamond {
    animation: gai-burst-node-spin 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gai-svg.is-active .gai-brackets {
    animation: gai-burst-brackets 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gai-svg.is-active .gai-ring-1 {
    animation: gai-burst-ring 0.72s ease-out forwards !important;
    animation-delay: 0s !important;
  }
  .gai-svg.is-active .gai-ring-2 {
    animation: gai-burst-ring 0.72s ease-out forwards !important;
    animation-delay: 0.14s !important;
  }
  .gai-svg.is-active .gai-sat-1 {
    animation: gai-burst-sat-1 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gai-svg.is-active .gai-sat-2 {
    animation: gai-burst-sat-2 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards !important;
  }
  .gai-svg.is-active .gai-sparkle {
    animation: gai-burst-sparkle 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }

  @keyframes gai-burst-ghost {
    0% { transform: translateY(0px) rotate(0deg); }
    26% { transform: translateY(3.4px) rotate(3.6deg); }
    58% { transform: translateY(-4.2px) rotate(-0.8deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes gai-burst-shadow {
    0%, 100% { transform: scaleX(1); opacity: 0.9; }
    26% { transform: scaleX(1.06); opacity: 0.98; }
    58% { transform: scaleX(0.82); opacity: 0.56; }
  }
  @keyframes gai-burst-glint {
    0% { transform: translate(-12px, 0px); opacity: 0; }
    28% { opacity: 1; }
    75% { transform: translate(12px, 0px); opacity: 0; }
    100% { transform: translate(12px, 0px); opacity: 0; }
  }
  @keyframes gai-burst-hand {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    28% { transform: translateY(-4.5px) rotate(-10deg); }
    65% { transform: translateY(-1.5px) rotate(-3deg); }
  }
  @keyframes gai-burst-node-spin {
    0% { transform: scale(1) rotate(0deg); }
    52% { transform: scale(1.14) rotate(90deg); }
    100% { transform: scale(1) rotate(90deg); }
  }
  @keyframes gai-burst-brackets {
    0%, 100% { transform: scale(1); opacity: 0.78; }
    36% { transform: scale(1.24); opacity: 1; }
    72% { transform: scale(1.06); opacity: 0.95; }
  }
  @keyframes gai-burst-ring {
    0% { transform: scale(0.82); opacity: 0.95; }
    100% { transform: scale(2.45); opacity: 0; }
  }
  @keyframes gai-burst-sat-1 {
    0%, 100% { transform: translate(0px, 0px); }
    38%, 68% { transform: translate(-5px, -3.5px); }
  }
  @keyframes gai-burst-sat-2 {
    0%, 100% { transform: translate(0px, 0px); }
    38%, 68% { transform: translate(5px, 3.5px); }
  }
  @keyframes gai-burst-sparkle {
    0%, 100% { transform: scale(0.8) rotate(0deg); opacity: 0.55; }
    35% { transform: scale(1.45) rotate(45deg); opacity: 1; }
    75% { transform: scale(1.1) rotate(90deg); opacity: 0.9; }
  }
  @media (prefers-reduced-motion: reduce) {
    .gai-svg *,
    .gai-svg.is-active * { animation: none !important; }
    .gai-svg .gai-ring-1 { opacity: 0.35; transform: scale(1.4); }
    .gai-svg .gai-sparkle { opacity: 0.85; }
  }
`

export function GhostArchitectIdle({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost Architect standing by',
}: GhostArchitectIdleProps) {
  const uid = useId()
  const ghostClipId = `${uid}-gai-ghost`
  const lensLClipId = `${uid}-gai-lens-l`
  const lensRClipId = `${uid}-gai-lens-r`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = [
    'gai-svg',
    paused ? 'is-paused' : '',
    active ? 'is-active' : '',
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
          <path d="M 60 56 C 60 37 71 30 86 30 C 101 30 112 37 112 56 L 112 103 C 112 109.5 107.5 111.5 103.5 111.5 C 99.5 111.5 97.5 106.5 94.7 106.5 C 91.9 106.5 90 111.5 86 111.5 C 82 111.5 80.1 106.5 77.3 106.5 C 74.5 106.5 72.5 111.5 68.5 111.5 C 64.5 111.5 60 109.5 60 103 Z" />
        </clipPath>
        <clipPath id={lensLClipId}>
          <circle cx="77.8" cy="60" r="5.6" />
        </clipPath>
        <clipPath id={lensRClipId}>
          <circle cx="94.2" cy="60" r="5.6" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="48"
          y1="133"
          x2="152"
          y2="133"
          stroke="var(--g-floor)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <ellipse className="gai-shadow" cx="86" cy="132.5" rx="23.5" ry="3.1" fill="var(--g-shadow)" />
        <ellipse
          className="gai-node-shadow"
          cx="138"
          cy="132.5"
          rx="9.5"
          ry="1.8"
          fill="var(--g-shadow)"
          opacity="0.55"
        />
      </g>

      <g className="gai-ghost">
        <ellipse
          cx="58.2"
          cy="83.5"
          rx="4.1"
          ry="3.1"
          transform="rotate(16 58.2 83.5)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />
        <path
          d="M 60 56 C 60 37 71 30 86 30 C 101 30 112 37 112 56 L 112 103 C 112 109.5 107.5 111.5 103.5 111.5 C 99.5 111.5 97.5 106.5 94.7 106.5 C 91.9 106.5 90 111.5 86 111.5 C 82 111.5 80.1 106.5 77.3 106.5 C 74.5 106.5 72.5 111.5 68.5 111.5 C 64.5 111.5 60 109.5 60 103 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${ghostClipId})`}>
          <path
            d="M 97.5 28 L 114 28 L 114 114 L 104.5 114 L 104.5 62 C 104.5 47 102.8 36 97.5 28 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M 60 56 C 60 37 71 30 86 30 C 101 30 112 37 112 56 L 112 103 C 112 109.5 107.5 111.5 103.5 111.5 C 99.5 111.5 97.5 106.5 94.7 106.5 C 91.9 106.5 90 111.5 86 111.5 C 82 111.5 80.1 106.5 77.3 106.5 C 74.5 106.5 72.5 111.5 68.5 111.5 C 64.5 111.5 60 109.5 60 103 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g className="gai-eye-track">
          <g className="gai-eye">
            <rect x="76.2" y="57.4" width="3.2" height="5.2" rx="1.6" fill="var(--g-stroke)" />
            <rect x="92.6" y="57.4" width="3.2" height="5.2" rx="1.6" fill="var(--g-stroke)" />
          </g>
        </g>

        <g className="gai-glasses">
          <circle cx="77.8" cy="60" r="6.2" fill="var(--g-lens)" />
          <circle cx="94.2" cy="60" r="6.2" fill="var(--g-lens)" />
          <g clipPath={`url(#${lensLClipId})`}>
            <g className="gai-glint">
              <line
                x1="74.2"
                y1="64.5"
                x2="80.5"
                y2="55.5"
                stroke="var(--g-stroke)"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.55"
              />
              <line
                x1="77.2"
                y1="64.8"
                x2="82"
                y2="57.8"
                stroke="var(--g-stroke)"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.4"
              />
            </g>
          </g>
          <g clipPath={`url(#${lensRClipId})`}>
            <g className="gai-glint">
              <line
                x1="90.6"
                y1="64.5"
                x2="96.9"
                y2="55.5"
                stroke="var(--g-stroke)"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.55"
              />
              <line
                x1="93.6"
                y1="64.8"
                x2="98.4"
                y2="57.8"
                stroke="var(--g-stroke)"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.4"
              />
            </g>
          </g>
          <circle cx="77.8" cy="60" r="6.2" fill="none" stroke="var(--g-stroke)" strokeWidth="1.5" />
          <circle cx="94.2" cy="60" r="6.2" fill="none" stroke="var(--g-stroke)" strokeWidth="1.5" />
          <path
            d="M 84 59.7 Q 86 58.2 88 59.7"
            fill="none"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="71.6"
            y1="59.4"
            x2="67.5"
            y2="58.4"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="100.4"
            y1="59.4"
            x2="104.5"
            y2="58.4"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        <g className="gai-hand">
          <path
            d="M 114.8 85.4 C 116.5 89.2 122 90.8 127 89 C 130.2 87.8 131.2 84.8 129.3 83.2 C 127.6 81.9 125.2 83.1 123 83.6 C 120.7 84.1 118.8 82.8 117 82.5 C 115 82.2 114 83.7 114.8 85.4 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <g className="gai-node">
        <circle
          className="gai-ring-1"
          cx="138"
          cy="63"
          r="10.5"
          fill="none"
          stroke="var(--g-ring)"
          strokeWidth="1.25"
        />
        <circle
          className="gai-ring-2"
          cx="138"
          cy="63"
          r="10.5"
          fill="none"
          stroke="var(--g-ring)"
          strokeWidth="1.25"
        />

        <g className="gai-sat-1">
          <line
            x1="138"
            y1="63"
            x2="122"
            y2="47"
            stroke="var(--g-muted)"
            strokeWidth="1"
            strokeLinecap="round"
            strokeDasharray="2 3"
          />
          <rect
            x="120.2"
            y="45.2"
            width="3.6"
            height="3.6"
            rx="0.6"
            fill="var(--g-node-fill)"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </g>

        <g className="gai-sat-2">
          <line
            x1="138"
            y1="63"
            x2="154"
            y2="79"
            stroke="var(--g-muted)"
            strokeWidth="1"
            strokeLinecap="round"
            strokeDasharray="2 3"
          />
          <rect
            x="152.2"
            y="77.2"
            width="3.6"
            height="3.6"
            rx="0.6"
            transform="rotate(45 154 79)"
            fill="var(--g-node-fill)"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </g>

        <g
          className="gai-brackets"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 124.5 54 L 124.5 49.5 L 129 49.5" />
          <path d="M 147 49.5 L 151.5 49.5 L 151.5 54" />
          <path d="M 124.5 72 L 124.5 76.5 L 129 76.5" />
          <path d="M 147 76.5 L 151.5 76.5 L 151.5 72" />
        </g>

        <g className="gai-node-diamond">
          <rect
            x="131"
            y="56"
            width="14"
            height="14"
            rx="2.4"
            transform="rotate(45 138 63)"
            fill="var(--g-node-fill)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect
            x="135.8"
            y="60.8"
            width="4.4"
            height="4.4"
            rx="0.9"
            transform="rotate(45 138 63)"
            fill="var(--g-node-core)"
          />
        </g>

        <g className="gai-sparkle">
          <path
            d="M 155 42.5 Q 155 46 158.5 46 Q 155 46 155 49.5 Q 155 46 151.5 46 Q 155 46 155 42.5 Z"
            fill="var(--g-node-core)"
            stroke="var(--g-node-core)"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  )
}

export default GhostArchitectIdle
