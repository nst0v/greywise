import styles from './reaction-icon.module.css';

import type { ForumReaction } from '@/modules/forum/types';

const gold = 'var(--color-reaction-gold)';
const sun = 'var(--color-reaction-sun)';
const shine = 'var(--color-reaction-shine)';
const blush = 'var(--color-reaction-blush)';
const ink = 'var(--color-reaction-ink)';
const rose = 'var(--color-reaction-rose)';
const red = 'var(--color-reaction-berry)';
const flame = 'var(--color-reaction-flame)';
const water = 'var(--color-reaction-water)';
const shade = 'var(--color-reaction-shadow)';
const heart = 'M16 28C11 24 2 18 2 10.6 2 3.2 11 1 16 7.6 21 1 30 3.2 30 10.6 30 18 21 24 16 28Z';

function Face({ laugh }: { laugh: boolean }) {
  return (
    <>
      <circle cx="16" cy="16" r="13.8" fill={gold} />
      <ellipse cx="16" cy="14.7" rx="13.35" ry="12.7" fill={sun} />
      <g fill={blush}>
        <ellipse cx="6.8" cy="17" rx="3.1" ry="2.2" />
        <ellipse cx="25.2" cy="17" rx="3.1" ry="2.2" />
      </g>
      {laugh ? (
        <>
          <path d="M6.5 13q3-6 6 0m7 0q3-6 6 0" fill="none" stroke={ink} strokeWidth="2.2" />
          <path d="M7.5 16Q16 18 24.5 16C24 29 8 29 7.5 16Z" fill={ink} />
          <path d="M9 16.3Q16 17.7 23 16.3L22 19Q16 20 10 19Z" fill={shine} />
          <path d="M11 24Q16 19 21 24Q16 28 11 24" fill={rose} />
          <path
            className={styles.drop}
            d="M5 14Q-1 16 1.6 19Q5 21 5 14M27 14Q33 16 30.4 19Q27 21 27 14"
            fill={water}
          />
        </>
      ) : (
        <>
          <path
            d="M6 10Q10 10 12 6M20 6Q22 10 26 10M13 23Q16 20 19 23"
            fill="none"
            stroke={ink}
            strokeWidth="1.8"
          />
          {[10, 22].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="14.25" rx="3.15" ry="3.7" fill={ink} />
              <circle cx={x - 1} cy="13" r="1.25" fill={shine} />
            </g>
          ))}
          <g className={styles.drop}>
            <path d="M8 16C7 18 2 22 5 25C8 28 13 24 8 16Z" fill={water} />
            <ellipse cx="6.5" cy="22.3" rx="0.85" ry="1.45" fill={shine} />
          </g>
        </>
      )}
    </>
  );
}

function Artwork({ type, outline }: { type: ForumReaction; outline: boolean }) {
  switch (type) {
    case 'heart':
      return outline ? (
        <path d={heart} fill="none" stroke={rose} strokeWidth="2.5" />
      ) : (
        <>
          <path d={heart} fill={red} />
          <path
            d="M16 25.3C11 21.7 3 16.7 2 10.4 2 3.2 11 1 16 7.6 21 1 30 3.2 30 10.4 29 16.7 21 21.7 16 25.3Z"
            fill={rose}
          />
          <path d="M6 11Q6.3 7 10.5 7" fill="none" stroke={shine} strokeWidth="2.1" />
        </>
      );
    case 'fire':
      return (
        <>
          <path
            d="M13 1C14 9 6 11 6 18Q4 16 4 14C0 24 8 30 16 30C28 30 33 18 23 8Q24 14 21 15C22 8 18 4 13 1"
            fill={flame}
          />
          <path
            d="M16 9C16 14 8 18 8 23C8 32 25 33 25 21Q24 23 22 23C22 17 20 14 16 9"
            fill={gold}
          />
          <path
            className={styles.flare}
            d="M16 18C17 22 11 24 12 27C13 31 21 31 21 26Q21 23 16 18"
            fill={shine}
          />
        </>
      );
    case 'laugh':
    case 'tears':
      return <Face laugh={type === 'laugh'} />;
    case 'clap':
      return (
        <>
          <path d="M13 7 12 3M18 7 20 2M23 9 27 6" fill="none" stroke={gold} strokeWidth="2.2" />
          <path
            className={styles.palm}
            d="M29 24Q33 18 27 13L23 10Q20 9 21 12L24 15 14 9Q11 8 11 11L16 22 24 28Z"
            fill={blush}
            stroke={shade}
            strokeWidth="0.8"
          />
          <path
            d="M17 29Q11 30 8 25L2 17Q1 14 4 15L10 21 3 11Q2 8 5 9L13 18 7 8Q6 5 9 6L17 16 13 9Q12 6 15 7L22 16 22 13Q23 10 25 12L26 19Q27 26 21 28Z"
            fill={gold}
            stroke={shade}
            strokeWidth="0.95"
          />
          <path d="M10 20L14 17 18 15Q22 17 22 21Q20 27 14 26Z" fill={sun} />
        </>
      );
  }
}

export function ReactionIcon({
  type,
  size = 26,
  outline = false,
}: {
  type: ForumReaction;
  size?: number;
  outline?: boolean;
}) {
  return (
    <svg
      className={styles.icon}
      width={size}
      height={size}
      data-reaction={type}
      viewBox="0 0 32 32"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <g className={styles.art}>
        <Artwork type={type} outline={outline} />
      </g>
      <path
        className={styles.spark}
        d="M16 1V-3M4 5 1 2M28 5 31 2M2 19-2 20M30 19 34 20"
        fill="none"
        stroke={gold}
        strokeWidth="2.3"
      />
    </svg>
  );
}
