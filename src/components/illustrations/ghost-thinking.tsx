import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostThinkingProps {
  /** Display width in pixels (default: 96; height scales at 4:3 unless provided). */
  width?: number
  /** Optional explicit height in pixels. */
  height?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Freeze all SVG animations cleanly in place. */
  paused?: boolean
  /** Trigger the 0.85s burst nod, node pulse, and concentric ripple ring. */
  burst?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--gt-body': '#27272a',
    '--gt-shade': '#18181b',
    '--gt-stroke': '#fafafa',
    '--gt-muted': '#71717a',
    '--gt-node-fill': '#18181b',
    '--gt-node-accent': '#fafafa',
    '--gt-orbit': 'rgba(250, 250, 250, 0.2)',
    '--gt-shadow': 'rgba(0, 0, 0, 0.48)',
  },
  light: {
    '--gt-body': '#ffffff',
    '--gt-shade': '#f4f4f5',
    '--gt-stroke': '#18181b',
    '--gt-muted': '#a1a1aa',
    '--gt-node-fill': '#ffffff',
    '--gt-node-accent': '#18181b',
    '--gt-orbit': 'rgba(24, 24, 27, 0.18)',
    '--gt-shadow': 'rgba(24, 24, 27, 0.1)',
  },
}

const SVG_STYLES = `
  .gt-svg.is-paused * { animation-play-state: paused !important; }

  .gt-svg .gt-shadow-pulse {
    transform-box: fill-box;
    transform-origin: center;
    animation: gt-shadow-pulse calc(2.7s / var(--speed, 1)) ease-in-out infinite;
  }

  .gt-svg .gt-orbit-guide {
    animation: gt-orbit-guide-pulse calc(2.7s / var(--speed, 1)) ease-in-out infinite;
  }

  .gt-svg .gt-float {
    transform-box: view-box;
    transform-origin: 80px 76px;
    animation: gt-float calc(2.7s / var(--speed, 1)) ease-in-out infinite;
  }

  .gt-svg .gt-eyes {
    animation: gt-eyes calc(2.7s / var(--speed, 1)) ease-in-out infinite;
  }
  .gt-svg .gt-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gt-blink calc(3.6s / var(--speed, 1)) ease-in-out infinite;
  }

  .gt-svg .gt-hand-r {
    transform-box: view-box;
    transform-origin: 106px 76px;
    animation: gt-hand-r calc(0.9s / var(--speed, 1)) ease-in-out infinite;
  }
  .gt-svg .gt-hand-l {
    transform-box: view-box;
    transform-origin: 54px 76px;
    animation: gt-hand-l calc(0.9s / var(--speed, 1)) ease-in-out infinite;
    animation-delay: calc(-0.45s / var(--speed, 1));
  }

  .gt-svg .gt-orbit-x {
    animation: gt-orbit-x calc(2.7s / var(--speed, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
  }
  .gt-svg .gt-orbit-y {
    animation: gt-orbit-y calc(2.7s / var(--speed, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
  }

  .gt-svg .gt-n1-x { animation-delay: 0s; }
  .gt-svg .gt-n1-y { animation-delay: calc(-0.675s / var(--speed, 1)); }

  .gt-svg .gt-n2-x { animation-delay: calc(-0.9s / var(--speed, 1)); }
  .gt-svg .gt-n2-y { animation-delay: calc(-1.575s / var(--speed, 1)); }

  .gt-svg .gt-n3-x { animation-delay: calc(-1.8s / var(--speed, 1)); }
  .gt-svg .gt-n3-y { animation-delay: calc(-2.475s / var(--speed, 1)); }

  .gt-svg .gt-tick-r {
    transform-box: fill-box;
    transform-origin: center left;
    opacity: 0;
    animation: gt-tick-flick-r calc(0.9s / var(--speed, 1)) ease-out infinite;
  }
  .gt-svg .gt-tick-l {
    transform-box: fill-box;
    transform-origin: center right;
    opacity: 0;
    animation: gt-tick-flick-l calc(0.9s / var(--speed, 1)) ease-out infinite;
    animation-delay: calc(-0.45s / var(--speed, 1));
  }

  .gt-svg .gt-burst-ring {
    transform-box: view-box;
    transform-origin: 80px 38px;
    opacity: 0;
  }

  .gt-svg .gt-node-core {
    transform-box: fill-box;
    transform-origin: center;
  }

  @keyframes gt-float {
    0%, 100% { transform: translateY(2.5px) rotate(-2.3deg); }
    50% { transform: translateY(-2.5px) rotate(2.3deg); }
  }

  @keyframes gt-shadow-pulse {
    0%, 100% { transform: scaleX(1.03); opacity: 0.92; }
    50% { transform: scaleX(0.84); opacity: 0.6; }
  }

  @keyframes gt-orbit-guide-pulse {
    0%, 100% { opacity: 0.55; }
    50% { opacity: 0.9; }
  }

  @keyframes gt-eyes {
    0%, 100% { transform: translate(2.1px, -1.6px); }
    25% { transform: translate(0px, -2.4px); }
    50% { transform: translate(-2.1px, -1.6px); }
    75% { transform: translate(0px, -1px); }
  }

  @keyframes gt-blink {
    0%, 82%, 88%, 100% { transform: scaleY(1); }
    85% { transform: scaleY(0.12); }
  }

  @keyframes gt-hand-r {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    22% { transform: translate(1.2px, -3.5px) rotate(-11deg); }
    58% { transform: translateY(0.8px) rotate(3deg); }
  }

  @keyframes gt-hand-l {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    22% { transform: translate(-1.2px, -3.5px) rotate(11deg); }
    58% { transform: translateY(0.8px) rotate(-3deg); }
  }

  @keyframes gt-orbit-x {
    0% { transform: translateX(38px); }
    50% { transform: translateX(-38px); }
    100% { transform: translateX(38px); }
  }

  @keyframes gt-orbit-y {
    0% { transform: translateY(15px) scale(1.08); }
    50% { transform: translateY(-15px) scale(0.86); }
    100% { transform: translateY(15px) scale(1.08); }
  }

  @keyframes gt-tick-flick-r {
    0% { opacity: 0; transform: translateX(-2px) scale(0.75); }
    18% { opacity: 0.9; transform: translateX(1px) scale(1); }
    46%, 100% { opacity: 0; transform: translateX(3px) scale(0.85); }
  }

  @keyframes gt-tick-flick-l {
    0% { opacity: 0; transform: translateX(2px) scale(0.75); }
    18% { opacity: 0.9; transform: translateX(-1px) scale(1); }
    46%, 100% { opacity: 0; transform: translateX(-3px) scale(0.85); }
  }

  .gt-svg.is-bursting .gt-float {
    animation: gt-burst-nod 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gt-svg.is-bursting .gt-burst-ring {
    animation: gt-burst-ring 0.82s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
  }
  .gt-svg.is-bursting .gt-node-core {
    animation: gt-burst-node-pulse 0.82s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gt-svg.is-bursting .gt-orbit-guide {
    animation: gt-burst-orbit 0.82s ease-out forwards !important;
  }

  @keyframes gt-burst-nod {
    0% { transform: translateY(0px) rotate(0deg); }
    24% { transform: translateY(4px) rotate(3.5deg); }
    56% { transform: translateY(-4px) rotate(-1.5deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }

  @keyframes gt-burst-ring {
    0% { opacity: 0.95; transform: scale(0.5); }
    100% { opacity: 0; transform: scale(2.18); }
  }

  @keyframes gt-burst-node-pulse {
    0%, 100% { transform: scale(1); }
    32% { transform: scale(1.34); }
    64% { transform: scale(0.95); }
  }

  @keyframes gt-burst-orbit {
    0%, 100% { opacity: 0.65; }
    30% { opacity: 1; }
  }

  @media (prefers-reduced-motion: reduce) {
    .gt-svg *,
    .gt-svg.is-bursting * {
      animation: none !important;
    }
    .gt-svg .gt-n1-x { transform: translateX(-34px); }
    .gt-svg .gt-n1-y { transform: translateY(-4px); }
    .gt-svg .gt-n2-x { transform: translateX(0px); }
    .gt-svg .gt-n2-y { transform: translateY(-15px); }
    .gt-svg .gt-n3-x { transform: translateX(34px); }
    .gt-svg .gt-n3-y { transform: translateY(-4px); }
    .gt-svg .gt-eyes { transform: translateY(-1.8px); }
  }
`

export function GhostThinking({
  width = 96,
  height,
  theme = 'dark',
  speed = 1,
  paused = false,
  burst = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost AI thinking and juggling layout nodes',
}: GhostThinkingProps) {
  const clipId = useId()
  const resolvedHeight = height ?? Math.round(width * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = [
    'gt-svg',
    paused ? 'is-paused' : '',
    burst ? 'is-bursting' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 120"
      width={width}
      height={resolvedHeight}
      role="img"
      aria-label={ariaLabel}
      style={svgStyle}
      className={classes}
    >
      <defs>
        <style>{SVG_STYLES}</style>
        <clipPath id={clipId}>
          <path d="M 55 62 C 55 45 65.5 38 80 38 C 94.5 38 105 45 105 62 L 105 97 C 105 102.5 101.2 104 97.5 103.5 C 94 103 92 98.5 88.5 98.5 C 85 98.5 83.5 103.5 80 103.5 C 76.5 103.5 75 98.5 71.5 98.5 C 68 98.5 66 103 62.5 103.5 C 58.8 104 55 102.5 55 97 Z" />
        </clipPath>
      </defs>

      <ellipse
        className="gt-shadow-pulse"
        cx="80"
        cy="111"
        rx="22"
        ry="3.2"
        fill="var(--gt-shadow)"
      />

      <g transform="translate(80 38) rotate(-6)">
        <ellipse
          className="gt-orbit-guide"
          cx="0"
          cy="0"
          rx="42"
          ry="15"
          fill="none"
          stroke="var(--gt-orbit)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="3 4"
        />
      </g>

      <g className="gt-float">
        <g className="gt-hand-l">
          <ellipse
            cx="53"
            cy="76"
            rx="4.8"
            ry="3.6"
            transform="rotate(-14 53 76)"
            fill="var(--gt-body)"
            stroke="var(--gt-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        <g className="gt-hand-r">
          <ellipse
            cx="107"
            cy="76"
            rx="4.8"
            ry="3.6"
            transform="rotate(14 107 76)"
            fill="var(--gt-body)"
            stroke="var(--gt-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        <path
          d="M 55 62 C 55 45 65.5 38 80 38 C 94.5 38 105 45 105 62 L 105 97 C 105 102.5 101.2 104 97.5 103.5 C 94 103 92 98.5 88.5 98.5 C 85 98.5 83.5 103.5 80 103.5 C 76.5 103.5 75 98.5 71.5 98.5 C 68 98.5 66 103 62.5 103.5 C 58.8 104 55 102.5 55 97 Z"
          fill="var(--gt-body)"
        />
        <g clipPath={`url(#${clipId})`}>
          <path
            d="M 91.5 36 L 107 36 L 107 106 L 97 106 L 97 64 C 97 51 95.5 42 91.5 36 Z"
            fill="var(--gt-shade)"
          />
        </g>
        <path
          d="M 55 62 C 55 45 65.5 38 80 38 C 94.5 38 105 45 105 62 L 105 97 C 105 102.5 101.2 104 97.5 103.5 C 94 103 92 98.5 88.5 98.5 C 85 98.5 83.5 103.5 80 103.5 C 76.5 103.5 75 98.5 71.5 98.5 C 68 98.5 66 103 62.5 103.5 C 58.8 104 55 102.5 55 97 Z"
          fill="none"
          stroke="var(--gt-stroke)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g className="gt-eyes">
          <g className="gt-blink">
            <ellipse cx="72.5" cy="64" rx="2.1" ry="2.8" fill="var(--gt-stroke)" />
            <ellipse cx="87.5" cy="64" rx="2.1" ry="2.8" fill="var(--gt-stroke)" />
          </g>
        </g>
      </g>

      <circle
        className="gt-burst-ring"
        cx="80"
        cy="38"
        r="12"
        fill="none"
        stroke="var(--gt-node-accent)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />

      <g transform="translate(80 38) rotate(-6)">
        <g className="gt-tick-l" stroke="var(--gt-muted)" strokeWidth="1.5" strokeLinecap="round">
          <line x1="-47" y1="-2.5" x2="-51" y2="-4" />
          <line x1="-47" y1="2.5" x2="-51" y2="4" />
        </g>
        <g className="gt-tick-r" stroke="var(--gt-muted)" strokeWidth="1.5" strokeLinecap="round">
          <line x1="47" y1="-2.5" x2="51" y2="-4" />
          <line x1="47" y1="2.5" x2="51" y2="4" />
        </g>

        <g className="gt-orbit-x gt-n1-x">
          <g className="gt-orbit-y gt-n1-y">
            <g className="gt-node-core">
              <rect
                x="-4"
                y="-4"
                width="8"
                height="8"
                rx="2"
                fill="var(--gt-node-fill)"
                stroke="var(--gt-stroke)"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="0" r="1.15" fill="var(--gt-stroke)" />
            </g>
          </g>
        </g>

        <g className="gt-orbit-x gt-n2-x">
          <g className="gt-orbit-y gt-n2-y">
            <g className="gt-node-core">
              <rect
                x="-3.5"
                y="-3.5"
                width="7"
                height="7"
                rx="1.2"
                transform="rotate(45)"
                fill="var(--gt-node-accent)"
              />
            </g>
          </g>
        </g>

        <g className="gt-orbit-x gt-n3-x">
          <g className="gt-orbit-y gt-n3-y">
            <g className="gt-node-core">
              <circle
                cx="0"
                cy="0"
                r="4"
                fill="var(--gt-node-fill)"
                stroke="var(--gt-stroke)"
                strokeWidth="1.75"
              />
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}

export default GhostThinking
