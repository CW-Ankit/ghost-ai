import React from 'react'

type CSSVars = React.CSSProperties & {
  [key: `--${string}`]: string | number
}

export interface GhostNoCollaboratorsProps {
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
  .gnc-svg.is-paused * { animation-play-state: paused !important; }
  .gnc-svg .gnc-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: gnc-shadow-bob calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-ghost {
    transform-box: view-box;
    transform-origin: 64px 76px;
    animation: gnc-ghost-offer calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-eyes {
    animation: gnc-eyes-glance calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: gnc-eyes-blink calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-card-rig {
    transform-box: view-box;
    transform-origin: 84px 82px;
    animation: gnc-card-offer calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-arc-1 {
    opacity: 0;
    animation: gnc-arc-pulse calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-arc-2 {
    opacity: 0;
    animation: gnc-arc-pulse calc(4.2s / var(--speed, 1)) ease-in-out infinite;
    animation-delay: calc(0.45s / var(--speed, 1));
  }
  .gnc-svg .gnc-seat-rig {
    transform-box: view-box;
    transform-origin: 146px 80px;
    animation: gnc-seat-breathe calc(4.2s / var(--speed, 1)) ease-in-out infinite;
  }
  .gnc-svg .gnc-seat-ring {
    transform-box: view-box;
    transform-origin: 146px 72px;
    opacity: 0;
  }
  .gnc-svg .gnc-zip-badge {
    transform-box: view-box;
    transform-origin: 111px 67px;
    opacity: 0;
  }

  @keyframes gnc-ghost-offer {
    0%, 100% { transform: translate(0px, 1.5px) rotate(0deg); }
    35%, 55% { transform: translate(3px, -2.5px) rotate(3deg); }
    80% { transform: translate(-0.5px, -1.5px) rotate(-0.5deg); }
  }
  @keyframes gnc-shadow-bob {
    0%, 100% { transform: translateX(0px) scaleX(1); opacity: 0.9; }
    35%, 55% { transform: translateX(3px) scaleX(0.88); opacity: 0.68; }
  }
  @keyframes gnc-eyes-glance {
    0%, 100% { transform: translate(1px, 0.5px); }
    35%, 60% { transform: translate(2.4px, -0.2px); }
  }
  @keyframes gnc-eyes-blink {
    0%, 76%, 82%, 100% { transform: scaleY(1); }
    79% { transform: scaleY(0.1); }
  }
  @keyframes gnc-card-offer {
    0%, 100% { transform: translate(0px, 0px) rotate(-2deg); }
    35%, 55% { transform: translate(3px, -1.5px) rotate(2deg); }
  }
  @keyframes gnc-arc-pulse {
    0%, 22%, 78%, 100% { opacity: 0; transform: translateX(-2px); }
    42%, 58% { opacity: 0.8; transform: translateX(1px); }
  }
  @keyframes gnc-seat-breathe {
    0%, 100% { transform: translateY(0px) scale(1); }
    50% { transform: translateY(-2px) scale(1.025); }
  }

  .gnc-svg.is-inviting .gnc-ghost {
    animation: gnc-burst-ghost 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnc-svg.is-inviting .gnc-card-rig {
    animation: gnc-burst-card 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnc-svg.is-inviting .gnc-zip-badge {
    animation: gnc-burst-zip 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnc-svg.is-inviting .gnc-seat-rig {
    animation: gnc-burst-seat 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
  }
  .gnc-svg.is-inviting .gnc-seat-ring {
    animation: gnc-burst-ring 0.82s ease-out forwards !important;
  }

  @keyframes gnc-burst-ghost {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
    28% { transform: translate(5px, -2px) rotate(4.5deg); }
    64% { transform: translate(2px, -1px) rotate(1.5deg); }
  }
  @keyframes gnc-burst-card {
    0%, 100% { transform: translate(0px, 0px) rotate(-2deg); }
    28% { transform: translate(7px, -2.5px) rotate(5deg); }
    65% { transform: translate(2px, -1px) rotate(1deg); }
  }
  @keyframes gnc-burst-zip {
    0% { opacity: 0; transform: translate(0px, 0px) scale(0.6); }
    18% { opacity: 1; transform: translate(6px, -4px) scale(1.05); }
    68% { opacity: 1; transform: translate(35px, 4px) scale(1); }
    100% { opacity: 0; transform: translate(37px, 5px) scale(0.4); }
  }
  @keyframes gnc-burst-seat {
    0%, 42%, 100% { transform: scale(1); }
    62% { transform: scale(1.08); }
  }
  @keyframes gnc-burst-ring {
    0%, 44% { opacity: 0; transform: scale(0.92); }
    58% { opacity: 0.95; transform: scale(1.05); }
    100% { opacity: 0; transform: scale(1.42); }
  }

  @media (prefers-reduced-motion: reduce) {
    .gnc-svg *, .gnc-svg.is-inviting * { animation: none !important; }
    .gnc-svg .gnc-arc-1, .gnc-svg .gnc-arc-2 { opacity: 0.55; }
  }
`

const GHOST_BODY_PATH =
  'M -25 -14 C -25 -32 -14.5 -40 0 -40 C 14.5 -40 25 -32 25 -14 L 25 28 C 25 35 20.5 37 16.5 37 C 12.5 37 10.8 32 8.3 32 C 5.8 32 4 37 0 37 C -4 37 -5.8 32 -8.3 32 C -10.8 32 -12.5 37 -16.5 37 C -20.5 37 -25 35 -25 28 Z'
const GHOST_SHADE_PATH =
  'M 11 -42 L 27 -42 L 27 40 L 17.5 40 L 17.5 -8 C 17.5 -22 15.8 -33 11 -42 Z'

export function GhostNoCollaborators({
  size = 160,
  theme = 'dark',
  speed = 1,
  paused = false,
  active = false,
  className = '',
  style,
  'aria-label': ariaLabel = 'Ghost warmly holding an invite card beside an empty collaborator seat',
}: GhostNoCollaboratorsProps) {
  const uid = React.useId()
  const clipId = `${uid}-gnc-clip`
  const height = Math.round(size * 0.75)

  const svgStyle: CSSVars = {
    '--speed': speed,
    ...PALETTES[theme],
    ...style,
  }

  const classes = ['gnc-svg', paused ? 'is-paused' : '', active ? 'is-inviting' : '', className]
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
          x1="24"
          y1="134"
          x2="176"
          y2="134"
          stroke="var(--g-floor)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse className="gnc-shadow" cx="64" cy="134" rx="22" ry="3.1" fill="var(--g-shadow)" />
        <ellipse cx="146" cy="134" rx="19" ry="2.8" fill="var(--g-shadow)" opacity="0.72" />
      </g>

      <g className="gnc-ghost">
        <ellipse
          cx="37.5"
          cy="84"
          rx="4.2"
          ry="3.2"
          transform="rotate(16 37.5 84)"
          fill="var(--g-body)"
          stroke="var(--g-stroke)"
          strokeWidth="1.75"
        />

        <g transform="translate(64 76)">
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
          <g className="gnc-eyes">
            <g className="gnc-blink">
              <ellipse cx="-7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
              <ellipse cx="7.5" cy="-12" rx="2.1" ry="3.1" fill="var(--g-stroke)" />
            </g>
          </g>
        </g>

        <g className="gnc-card-rig">
          <rect
            x="82"
            y="67"
            width="30"
            height="22"
            rx="4"
            fill="var(--g-surface)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="90.5" cy="77.5" r="3.4" fill="none" stroke="var(--g-stroke)" strokeWidth="1.25" />
          <line
            x1="97"
            y1="75"
            x2="107"
            y2="75"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <line
            x1="97"
            y1="79.5"
            x2="104.5"
            y2="79.5"
            stroke="var(--g-muted)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <circle
            cx="111"
            cy="68"
            r="5.2"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.5"
          />
          <line
            x1="108.6"
            y1="68"
            x2="113.4"
            y2="68"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <line
            x1="111"
            y1="65.6"
            x2="111"
            y2="70.4"
            stroke="var(--g-stroke)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <ellipse
            cx="83"
            cy="83.5"
            rx="4.5"
            ry="3.4"
            transform="rotate(-14 83 83.5)"
            fill="var(--g-body)"
            stroke="var(--g-stroke)"
            strokeWidth="1.75"
          />
        </g>
      </g>

      <g fill="none" stroke="var(--g-muted)" strokeWidth="1.25" strokeLinecap="round">
        <path className="gnc-arc-1" d="M 116.5 72 A 10 10 0 0 1 116.5 84" />
        <path className="gnc-arc-2" d="M 120.5 69 A 14 14 0 0 1 120.5 87" />
      </g>

      <g className="gnc-zip-badge">
        <circle cx="111" cy="67" r="4.5" fill="var(--g-stroke)" />
        <line
          x1="109"
          y1="67"
          x2="113"
          y2="67"
          stroke="var(--g-surface)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <line
          x1="111"
          y1="65"
          x2="111"
          y2="69"
          stroke="var(--g-surface)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </g>

      <g className="gnc-seat-rig">
        <circle
          className="gnc-seat-ring"
          cx="146"
          cy="72"
          r="20"
          fill="none"
          stroke="var(--g-stroke)"
          strokeWidth="1.5"
        />
        <circle
          cx="146"
          cy="72"
          r="18"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="4 3.5"
        />
        <circle cx="146" cy="66.5" r="4.4" fill="none" stroke="var(--g-subtle)" strokeWidth="1.5" />
        <path
          d="M 137.2 81.2 C 138.4 76.2 141.8 74.2 146 74.2 C 150.2 74.2 153.6 76.2 154.8 81.2"
          fill="none"
          stroke="var(--g-subtle)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect
          x="128"
          y="98"
          width="36"
          height="9"
          rx="4.5"
          fill="none"
          stroke="var(--g-muted)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="4 3"
        />
      </g>
    </svg>
  )
}

export default GhostNoCollaborators
