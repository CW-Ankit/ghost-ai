import React, { useId } from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostEmptySpecsProps {
  /** Display width in pixels (height scales automatically at 4:3). */
  size?: number
  /** Monochrome zinc palette preset. */
  theme?: 'dark' | 'light'
  /** Animation playback speed multiplier (default: 1). */
  speed?: number
  /** Pause all SVG animations. */
  paused?: boolean
  /** Trigger the 0.9s interactive blueprint drafting burst. */
  writing?: boolean
  className?: string
  style?: React.CSSProperties
  'aria-label'?: string
}

const PALETTES: Record<'dark' | 'light', CSSVars> = {
  dark: {
    '--g-body': '#27272a',
    '--g-shade': '#18181b',
    '--g-stroke': '#e4e4e7',
    '--g-scroll': '#18181b',
    '--g-scroll-curl': '#27272a',
    '--g-grid': 'rgba(255, 255, 255, 0.14)',
    '--g-pen-body': '#3f3f46',
    '--g-pen-band': '#a1a1aa',
    '--g-pen-nib': '#e4e4e7',
    '--g-shadow': 'rgba(0, 0, 0, 0.45)',
    '--g-ink': '#a1a1aa',
  },
  light: {
    '--g-body': '#ffffff',
    '--g-shade': '#f4f4f5',
    '--g-stroke': '#18181b',
    '--g-scroll': '#ffffff',
    '--g-scroll-curl': '#e4e4e7',
    '--g-grid': 'rgba(24, 24, 27, 0.14)',
    '--g-pen-body': '#e4e4e7',
    '--g-pen-band': '#52525b',
    '--g-pen-nib': '#18181b',
    '--g-shadow': 'rgba(24, 24, 27, 0.08)',
    '--g-ink': '#52525b',
  },
}

const SVG_STYLES = `
  .gesp-svg.is-paused * { animation-play-state: paused !important; }
  .gesp-svg .gesp-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gesp-shadow-loop calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-scroll-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gesp-scroll-shadow-loop calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-scroll-group {
    transform-box: view-box;
    transform-origin: 120px 106px;
    animation: gesp-scroll-float calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-cursor {
    animation: gesp-cursor-blink calc(1.1s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-draft-line-1 { stroke-dasharray: 44; stroke-dashoffset: 44; opacity: 0; }
  .gesp-svg .gesp-draft-line-2 { stroke-dasharray: 38; stroke-dashoffset: 38; opacity: 0; }
  .gesp-svg .gesp-draft-line-3 { stroke-dasharray: 28; stroke-dashoffset: 28; opacity: 0; }
  .gesp-svg .gesp-ghost-group {
    transform-box: view-box;
    transform-origin: 62px 70px;
    animation: gesp-ghost-hover calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-gaze {
    animation: gesp-gaze-track calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gesp-eye-blink calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-hand-r {
    transform-box: view-box;
    transform-origin: 88px 64px;
    animation: gesp-hand-poise calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-pen-group {
    transform-box: view-box;
    transform-origin: 115px 89px;
    animation: gesp-pen-idle calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gesp-svg .gesp-poise-tick {
    transform-box: fill-box;
    transform-origin: center;
    opacity: 0;
    animation: gesp-poise-pulse calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }

  @keyframes gesp-ghost-hover {
    0%, 100% { transform: translate(0px, 1.5px) rotate(-1.5deg); }
    28% { transform: translate(1.2px, -3.5px) rotate(1.6deg); }
    55% { transform: translate(2px, 0.8px) rotate(2deg); }
    78% { transform: translate(0.6px, -3px) rotate(-0.6deg); }
  }
  @keyframes gesp-shadow-loop {
    0%, 100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    28% { transform: translateX(1.2px) scaleX(0.84); opacity: 0.62; }
    55% { transform: translateX(2px) scaleX(0.96); opacity: 0.84; }
    78% { transform: translateX(0.6px) scaleX(0.86); opacity: 0.66; }
  }
  @keyframes gesp-scroll-float {
    0%, 100% { transform: translateY(-1px); }
    50% { transform: translateY(1.2px); }
  }
  @keyframes gesp-scroll-shadow-loop {
    0%, 100% { transform: scaleX(0.95); opacity: 0.72; }
    50% { transform: scaleX(1.02); opacity: 0.9; }
  }
  @keyframes gesp-gaze-track {
    0%, 100% { transform: translate(0px, 0px); }
    18% { transform: translate(0.4px, 0.9px); }
    56% { transform: translate(2px, 0.3px); }
    70% { transform: translate(1.8px, 1px); }
  }
  @keyframes gesp-eye-blink {
    0%, 76%, 82%, 100% { transform: scaleY(1); }
    79% { transform: scaleY(0.1); }
  }
  @keyframes gesp-hand-poise {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    18% { transform: translate(1.5px, 1.8px) rotate(6deg); }
    36% { transform: translate(0.8px, -1.6px) rotate(-5deg); }
    56% { transform: translate(2.4px, -1px) rotate(-3deg); }
    70% { transform: translate(2px, 1.4px) rotate(5deg); }
  }
  @keyframes gesp-pen-idle {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    18% { transform: translate(-2.4px, 3.8px) rotate(-3.5deg); }
    36% { transform: translate(1px, -3px) rotate(2deg); }
    56% { transform: translate(11px, -2px) rotate(3.2deg); }
    70% { transform: translate(8.5px, 2.8px) rotate(-2.4deg); }
    86% { transform: translate(2px, -2.2px) rotate(1.2deg); }
  }
  @keyframes gesp-poise-pulse {
    0%, 11%, 26%, 62%, 78%, 100% { opacity: 0; transform: scale(0.75); }
    18% { opacity: 0.88; transform: scale(1.06); }
    70% { opacity: 0.8; transform: scale(1.02); }
  }
  @keyframes gesp-cursor-blink {
    0%, 42%, 100% { opacity: 0.95; }
    54%, 88% { opacity: 0.12; }
  }

  .gesp-svg.is-writing .gesp-ghost-group {
    animation: gesp-write-ghost 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gesp-svg.is-writing .gesp-hand-r {
    animation: gesp-write-hand 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gesp-svg.is-writing .gesp-gaze {
    animation: gesp-write-gaze 0.9s ease-in-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-scroll-group {
    animation: gesp-write-scroll 0.9s ease-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-pen-group {
    animation: gesp-write-pen 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gesp-svg.is-writing .gesp-poise-tick {
    animation: gesp-write-ticks 0.9s ease-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-cursor {
    animation: gesp-write-cursor 0.9s ease-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-draft-line-1 {
    animation: gesp-draw-line-1 0.9s ease-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-draft-line-2 {
    animation: gesp-draw-line-2 0.9s ease-out forwards !important;
  }
  .gesp-svg.is-writing .gesp-draft-line-3 {
    animation: gesp-draw-line-3 0.9s ease-out forwards !important;
  }

  @keyframes gesp-write-ghost {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    16%, 72% { transform: translate(4px, 1.8px) rotate(5deg); }
  }
  @keyframes gesp-write-hand {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    24% { transform: translate(4px, 1px) rotate(8deg); }
    52% { transform: translate(3px, 2.5px) rotate(4deg); }
    74% { transform: translate(2.5px, 3.5px) rotate(6deg); }
  }
  @keyframes gesp-write-gaze {
    0%, 100% { transform: translate(0px, 0px); }
    26% { transform: translate(2.6px, 1.4px); }
    54% { transform: translate(2.2px, 1.8px); }
    76% { transform: translate(1.8px, 2px); }
  }
  @keyframes gesp-write-scroll {
    0%, 100% { transform: translateY(0px); }
    14%, 76% { transform: translateY(0.8px); }
  }
  @keyframes gesp-write-pen {
    0% { transform: translate(0px, 0px) rotate(0deg); }
    10% { transform: translate(-7px, 11.5px) rotate(-6deg); }
    30% { transform: translate(35px, 11.5px) rotate(4deg); }
    38% { transform: translate(-7px, 18px) rotate(-5deg); }
    56% { transform: translate(28px, 18px) rotate(3deg); }
    64% { transform: translate(-7px, 24.5px) rotate(-4deg); }
    80% { transform: translate(19px, 24.5px) rotate(2deg); }
    100% { transform: translate(0px, 0px) rotate(0deg); }
  }
  @keyframes gesp-write-ticks {
    0%, 6%, 84%, 100% { opacity: 0; transform: scale(0.7); }
    14%, 40%, 66% { opacity: 0.95; transform: scale(1.12); }
    28%, 54%, 78% { opacity: 0.35; transform: scale(0.9); }
  }
  @keyframes gesp-write-cursor {
    0%, 100% { opacity: 0.9; }
    10%, 84% { opacity: 0; }
  }
  @keyframes gesp-draw-line-1 {
    0%, 10% { stroke-dashoffset: 44; opacity: 0; }
    12% { opacity: 1; }
    30%, 78% { stroke-dashoffset: 0; opacity: 0.95; }
    100% { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes gesp-draw-line-2 {
    0%, 38% { stroke-dashoffset: 38; opacity: 0; }
    40% { opacity: 1; }
    56%, 80% { stroke-dashoffset: 0; opacity: 0.92; }
    100% { stroke-dashoffset: 0; opacity: 0; }
  }
  @keyframes gesp-draw-line-3 {
    0%, 64% { stroke-dashoffset: 28; opacity: 0; }
    66% { opacity: 1; }
    80% { stroke-dashoffset: 0; opacity: 0.9; }
    100% { stroke-dashoffset: 0; opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .gesp-svg *,
    .gesp-svg.is-writing * { animation: none !important; }
    .gesp-svg .gesp-cursor { opacity: 0.85; }
    .gesp-svg .gesp-poise-tick { opacity: 0.45; }
  }
`

export function GhostEmptySpecs({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  writing = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost AI hovering over a blank blueprint scroll with a floating pen',
}: GhostEmptySpecsProps) {
  const ghostClipId = useId()
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = [
    'gesp-svg',
    paused ? 'is-paused' : '',
    writing ? 'is-writing' : '',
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
          <path d="M 38 47 C 38 29 48.5 22 63 22 C 77.5 22 88 29 88 47 L 88 83 C 88 89 84 91 80.2 91 C 76.4 91 74.4 86 71.6 86 C 68.8 86 66.8 91 63 91 C 59.2 91 57.2 86 54.4 86 C 51.6 86 49.6 91 45.8 91 C 42 91 38 89 38 83 Z" />
        </clipPath>
      </defs>

      <g>
        <line
          x1="28"
          y1="135.5"
          x2="174"
          y2="135.5"
          stroke="var(--g-grid)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse className="gesp-shadow" cx="63" cy="135" rx="22" ry="3" fill="var(--g-shadow)" />
        <ellipse
          className="gesp-scroll-shadow"
          cx="122"
          cy="135"
          rx="36"
          ry="3"
          fill="var(--g-shadow)"
        />
      </g>

      <g className="gesp-scroll-group">
        <rect
          x="160"
          y="90.5"
          width="8"
          height="31.5"
          rx="4"
          fill="var(--g-scroll-curl)"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect
          x="78"
          y="90"
          width="84"
          height="32"
          rx="1.5"
          fill="var(--g-scroll)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <rect
          x="72"
          y="87"
          width="10"
          height="37"
          rx="5"
          fill="var(--g-scroll-curl)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M 75.3 91.6 C 75.3 90.3 76.2 89.6 77.2 89.6 C 78.3 89.6 79 90.4 79 91.4 C 79 92.3 78.2 93 77.2 93 C 76.6 93 76.2 92.6 76.2 92.1"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="72.5"
          y1="95.2"
          x2="81.5"
          y2="95.2"
          stroke="var(--g-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        <g stroke="var(--g-grid)" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M 86 96.2 L 86 93.8 L 88.4 93.8" />
          <path d="M 155.6 93.8 L 158 93.8 L 158 96.2" />
          <path d="M 86 115.8 L 86 118.2 L 88.4 118.2" />
          <path d="M 155.6 118.2 L 158 118.2 L 158 115.8" />
        </g>

        <rect
          x="89"
          y="97.5"
          width="13.5"
          height="17"
          rx="1.5"
          fill="none"
          stroke="var(--g-grid)"
          strokeWidth="1.25"
        />
        <line x1="89" y1="102.5" x2="102.5" y2="102.5" stroke="var(--g-grid)" strokeWidth="1.25" />

        <g stroke="var(--g-grid)" strokeWidth="1.25" strokeLinecap="round" strokeDasharray="3 3">
          <line x1="108" y1="100.5" x2="152" y2="100.5" />
          <line x1="108" y1="107" x2="146" y2="107" />
          <line x1="108" y1="113.5" x2="138" y2="113.5" />
        </g>

        <line
          className="gesp-cursor"
          x1="108"
          y1="97.8"
          x2="108"
          y2="103.2"
          stroke="var(--g-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          className="gesp-draft-line-1"
          x1="108"
          y1="100.5"
          x2="150"
          y2="100.5"
          stroke="var(--g-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          className="gesp-draft-line-2"
          x1="108"
          y1="107"
          x2="143"
          y2="107"
          stroke="var(--g-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          className="gesp-draft-line-3"
          x1="108"
          y1="113.5"
          x2="134"
          y2="113.5"
          stroke="var(--g-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      <g className="gesp-ghost-group">
        <ellipse
          cx="36.5"
          cy="67.5"
          rx="4.2"
          ry="3.2"
          transform="rotate(18 36.5 67.5)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />
        <path
          d="M 38 47 C 38 29 48.5 22 63 22 C 77.5 22 88 29 88 47 L 88 83 C 88 89 84 91 80.2 91 C 76.4 91 74.4 86 71.6 86 C 68.8 86 66.8 91 63 91 C 59.2 91 57.2 86 54.4 86 C 51.6 86 49.6 91 45.8 91 C 42 91 38 89 38 83 Z"
          fill="var(--g-body)"
        />
        <g clipPath={`url(#${ghostClipId})`}>
          <path
            d="M 36 20 L 51 20 C 45.5 29 44.5 41 44.5 54 L 44.5 94 L 36 94 Z"
            fill="var(--g-shade)"
          />
        </g>
        <path
          d="M 38 47 C 38 29 48.5 22 63 22 C 77.5 22 88 29 88 47 L 88 83 C 88 89 84 91 80.2 91 C 76.4 91 74.4 86 71.6 86 C 68.8 86 66.8 91 63 91 C 59.2 91 57.2 86 54.4 86 C 51.6 86 49.6 91 45.8 91 C 42 91 38 89 38 83 Z"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g className="gesp-face">
          <g className="gesp-gaze">
            <g className="gesp-blink">
              <rect
                className="gesp-eye-l"
                x="59.5"
                y="48.5"
                width="3.5"
                height="5.5"
                rx="1.75"
                fill="var(--g-stroke)"
              />
              <rect
                className="gesp-eye-r"
                x="72.5"
                y="48.5"
                width="3.5"
                height="5.5"
                rx="1.75"
                fill="var(--g-stroke)"
              />
            </g>
          </g>
        </g>

        <g className="gesp-hand-r">
          <ellipse
            cx="90.5"
            cy="64"
            rx="4.4"
            ry="3.3"
            transform="rotate(-22 90.5 64)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>

      <g className="gesp-pen-group">
        <g className="gesp-poise-tick" stroke="var(--g-ink)" strokeWidth="1.25" strokeLinecap="round">
          <line x1="105.5" y1="84.5" x2="109" y2="86.2" />
          <line x1="115.5" y1="95.2" x2="117.6" y2="92" />
        </g>

        <g transform="translate(115 89) rotate(-48)">
          <path
            d="M 43 -4.1 L 47.2 -4.1 C 49.4 -4.1 50.8 -2.4 50.8 0 C 50.8 2.4 49.4 4.1 47.2 4.1 L 43 4.1 Z"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect
            x="10.5"
            y="-4.1"
            width="29"
            height="8.2"
            fill="var(--g-pen-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect
            x="39.2"
            y="-4.1"
            width="4.4"
            height="8.2"
            fill="var(--g-pen-band)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line
            x1="14.5"
            y1="-1.3"
            x2="23.5"
            y2="-1.3"
            stroke="var(--g-pen-band)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <line
            x1="14.5"
            y1="1.3"
            x2="20"
            y2="1.3"
            stroke="var(--g-pen-band)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M 10.5 -4.1 L 0 0 L 10.5 4.1 Z"
            fill="var(--g-scroll-curl)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 4.4 -1.7 L 0 0 L 4.4 1.7 Z"
            fill="var(--g-pen-nib)"
            stroke="var(--g-pen-nib)"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  )
}

export default GhostEmptySpecs
