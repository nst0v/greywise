import { Avatar } from '@/components/ui/primitives';
import { getLevel } from '@/modules/badges/levels';

import styles from './badges.module.css';
import { badgeLabels } from './labels';

import type { NamespacedTranslator } from '@/i18n/messages';

export function LevelProgress({ xp, t }: { xp: number; t: NamespacedTranslator<'badges'> }) {
  const level = getLevel(xp);
  const labels = badgeLabels(t);
  return (
    <div className={styles.level}>
      <strong>{labels[level.key]}</strong>
      <span>{t('xp', { count: xp })}</span>
      {level.next !== null ? (
        <>
          <progress
            className={styles.progress}
            value={level.progress}
            max={1}
            aria-label={t('nextLevel', { count: Math.max(0, level.next - xp) })}
          />
          <small>{t('nextLevel', { count: Math.max(0, level.next - xp) })}</small>
        </>
      ) : (
        <small>{t('highestLevel')}</small>
      )}
    </div>
  );
}
export function LevelAvatar({ name, src, xp }: { name: string; src?: string; xp: number }) {
  const level = getLevel(xp);
  const perimeter = 2 * Math.PI * 37;
  return (
    <span className={styles.ring} data-level={level.level}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle className={styles.ringTrack} cx="40" cy="40" r="37" fill="none" strokeWidth="3" />
        <circle
          className={styles.ringValue}
          cx="40"
          cy="40"
          r="37"
          fill="none"
          strokeWidth="3"
          strokeDasharray={perimeter}
          strokeDashoffset={perimeter * (1 - level.progress)}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <Avatar name={name} src={src} />
    </span>
  );
}
