import { BadgeArt } from './BadgeArt';
import styles from './badges.module.css';

import type { ForumAuthor } from '@/modules/forum/types';

export function BadgeChips({ badges }: { badges: ForumAuthor['badges'] }) {
  return (
    <span className={styles.chips}>
      {badges?.slice(0, 2).map((badge) => (
        <span key={badge.code} title={badge.title} aria-label={badge.title}>
          <BadgeArt code={badge.code} rarity={badge.rarity} />
        </span>
      ))}
    </span>
  );
}
