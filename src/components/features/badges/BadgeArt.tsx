import styles from './badges.module.css';

import type { BadgeRarity } from '@/modules/badges/types';

// Each catalog mark has its own engraved motif; artist-created badges use the rosette.
const motifs: Record<string, string> = {
  'first-day': 'M20 40h24M24 35a8 8 0 0 1 16 0M32 17v6m-13 1 5 4m21-4-5 4M19 45h26',
  newcomer: 'M20 32q12-22 24 0M24 28v13m16-13v13M25 42h14',
  fan: 'M22 30c-4-10 10-13 10-4 0-9 14-6 10 4L32 43Z',
  superfan: 'm32 18 4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1Z',
  legend: 'm19 25 7 5 6-12 6 12 7-5-4 18H23ZM24 47h16',
  vip: 'm20 25 6 5 6-9 6 9 6-5-3 17H23ZM26 46h12',
  'early-100': 'M25 22h14v22H25m0-16h14M21 25v15m22-15v15M29 33h6m-6 5h6',
  'concert-goer': 'M23 41V24l18-4v17m-18 0c-8-3-8 8 0 5m18-9c-8-3-8 8 0 5M23 29l18-4',
  'release-day-listener':
    'M19 35v-4a13 13 0 0 1 26 0v4M19 31h5v12h-5Zm21 0h5v12h-5ZM29 22l6 4-6 4Z',
  'contest-winner':
    'M24 20h16v12a8 8 0 0 1-16 0ZM24 24h-6v5q0 8 8 8m14-13h6v5q0 8-8 8M32 40v7m-7 0h14',
  'fan-of-month':
    'M32 18v6m0 16v6M18 32h6m16 0h6M22 22l4 4m12 12 4 4m0-20-4 4M26 38l-4 4M32 25a7 7 0 1 0 0 14 7 7 0 0 0 0-14',
  'top-commenter': 'M20 22h24v17H31l-8 7v-7h-3ZM25 28h14m-14 5h10',
  collector: 'M21 26h22v20H21Zm5 0v-3a6 6 0 0 1 12 0v3M21 32h22M29 36h6',
  student: 'm18 27 14-7 14 7-14 7Zm6 4v10q8 6 16 0V31m6-4v13',
  'secret-night': 'M39 19a15 15 0 1 0 7 25 17 17 0 0 1-7-25M24 22v6m-3-3h6',
  'secret-streak': 'M34 18c-2 12 12 15 7 25-6 11-22 5-18-6l7-10c-1 8 6 8 4 17 8-6 1-13 0-26Z',
  'secret-heart': 'M21 32q-6-12 5-12l6 6 6-6q11 0 5 12L32 46ZM27 32h10m-5-5v10',
};
export function BadgeArt({
  code,
  rarity,
  locked = false,
}: {
  code: string;
  rarity: BadgeRarity;
  locked?: boolean;
}) {
  const aliases: Record<string, string> = {
    'level-newcomer': 'first-day',
    'level-fan': 'fan',
    'level-superfan': 'superfan',
    'level-legend': 'legend',
    'secret-midnight': 'secret-night',
    'secret-week': 'secret-streak',
    'secret-cam': 'secret-heart',
  };
  const motif =
    motifs[aliases[code] ?? code] ??
    'm32 19 5 7 8 2-2 8-6 6-5 3-5-3-6-6-2-8 8-2ZM27 46l-3 8 8-5 8 5-3-8';
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${styles.art} ${styles[rarity]} ${locked ? styles.locked : ''}`}
      aria-hidden="true"
      fill="none"
    >
      <circle cx="32" cy="32" r="29" stroke="currentColor" />
      <circle cx="32" cy="32" r="25" stroke="currentColor" strokeDasharray="1 4" />
      <path
        d={motif}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
