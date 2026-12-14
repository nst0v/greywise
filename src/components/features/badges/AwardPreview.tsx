import { awardCollections } from '@/modules/badges/presentation';

import styles from './awards.module.css';
import { BadgeViewer } from './BadgeViewer';

import type { NamespacedTranslator } from '@/i18n/messages';
import type { BadgeView } from '@/modules/badges/types';

export function AwardPreview({
  badges,
  signedIn,
  t,
}: {
  badges: BadgeView[];
  signedIn: boolean;
  t: NamespacedTranslator<'badges'>;
}) {
  const { medals, accessories, club } = awardCollections(badges);
  const items = accessories.length ? accessories : club.slice(0, 4);
  if (!medals.length && !items.length) return <p>{t('empty')}</p>;
  return (
    <div className={styles.preview}>
      {medals.length > 0 && (
        <ol className={styles.medals} aria-label={t('medals')}>
          {medals.map((medal) => (
            <li key={medal.badge.id}>
              <BadgeViewer badge={medal.badge} signedIn={signedIn} medal={medal} />
            </li>
          ))}
        </ol>
      )}
      {items.length > 0 && (
        <div
          className={styles.tray}
          role="group"
          aria-label={accessories.length ? t('fashion') : t('club')}
        >
          {items.map((badge) => (
            <BadgeViewer key={badge.id} badge={badge} signedIn={signedIn} />
          ))}
        </div>
      )}
    </div>
  );
}
