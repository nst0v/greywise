import type { PinColor } from '@/modules/fan-map/schema';

// A single set of dies serves the atlas, the open editor and the colour picker.
export function PinFinish() {
  const shape =
    'M16 28.5C14.3 28.5 2 19.4 2 11C2 5.9 5.3 2.4 9.7 2.4C12.4 2.4 14.5 3.7 16 6C17.5 3.7 19.6 2.4 22.3 2.4C26.7 2.4 30 5.9 30 11C30 19.4 17.7 28.5 16 28.5Z';
  return (
    <svg aria-hidden width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="fan-gilt" x1="0" y1="0" x2="0.8" y2="1">
          <stop stopColor="var(--color-reaction-shadow)" />
          <stop offset=".22" stopColor="var(--color-reaction-shine)" />
          <stop offset=".45" stopColor="var(--color-reaction-sun)" />
          <stop offset=".69" stopColor="var(--color-reaction-shadow)" />
          <stop offset=".88" stopColor="var(--color-map-sand)" />
          <stop offset="1" stopColor="var(--color-reaction-shadow)" />
        </linearGradient>
        <radialGradient id="fan-lacquer" cx=".35" cy=".2" r=".78">
          <stop stopColor="var(--color-white)" stopOpacity=".24" />
          <stop offset=".55" stopColor="var(--color-white)" stopOpacity="0" />
          <stop offset=".86" stopColor="var(--color-ink)" stopOpacity=".12" />
          <stop offset="1" stopColor="var(--color-ink)" stopOpacity=".42" />
        </radialGradient>
        <g id="fan-needle">
          <path d="M14.4 26H17.6L16.35 38H15.65Z" fill="var(--color-reaction-ink)" />
          <path d="M15 26H16L15.95 36Z" fill="var(--color-reaction-shine)" />
        </g>
        <g id="fan-jewel" strokeLinejoin="round">
          <path
            d={shape}
            transform="translate(0 1)"
            stroke="var(--color-reaction-ink)"
            strokeWidth="2"
            fill="var(--color-reaction-ink)"
          />
          <path d={shape} stroke="var(--color-reaction-ink)" strokeWidth="3" />
          <path d={shape} stroke="url(#fan-gilt)" strokeWidth="2.25" />
          <path
            d={shape}
            fill="url(#fan-lacquer)"
            stroke="var(--color-ink)"
            strokeOpacity=".24"
            strokeWidth=".5"
            transform="translate(1.28 1.24) scale(.92)"
          />
          <path
            d="M5.7 10.8Q6.3 6.7 10.35 6.3"
            stroke="var(--color-white)"
            strokeWidth="1.55"
            strokeLinecap="round"
            fill="none"
            opacity=".7"
          />
        </g>
      </defs>
    </svg>
  );
}

export function Heart({ color, needle = false }: { color: PinColor; needle?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox={needle ? '0 0 32 39' : '0 0 32 32'}
      fill={`var(--color-pin-${color})`}
    >
      {needle && <use href="#fan-needle" />}
      <use href="#fan-jewel" />
    </svg>
  );
}
