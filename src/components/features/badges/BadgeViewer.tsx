'use client';

import { Check, LockKeyhole, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';

import { PageLink } from '@/components/ui/page-link';

import styles from './awards.module.css';
import { BadgeArt } from './BadgeArt';
import { badgeLabels } from './labels';

import type { ClubMedal } from '@/modules/badges/presentation';
import type { BadgeView } from '@/modules/badges/types';

export function AwardProgress({ badge }: { badge: BadgeView }) {
  const t = useTranslations('badges');
  const { progress } = badge;
  if (!badge.locked)
    return (
      <span className={styles.earned}>
        <Check size={16} aria-hidden />
        {t('collected')}
      </span>
    );
  if (badge.secret || !progress || progress.target < 2) return <span>{t('locked')}</span>;
  return (
    <span className={styles.progress}>
      <progress
        value={progress.current}
        max={progress.target}
        aria-label={t('progress', progress)}
      />
      {t('progress', progress)}
    </span>
  );
}

export function BadgeViewer({
  badge,
  signedIn,
  medal,
}: {
  badge: BadgeView;
  signedIn: boolean;
  medal?: ClubMedal;
}) {
  const t = useTranslations('badges');
  const locale = useLocale();
  const hidden = badge.secret && badge.locked;
  const code = hidden ? 'secret' : badge.code;
  const name = hidden ? t('secret') : badge.title || t('unnamed');
  const labels = badgeLabels(t);
  const title = medal ? labels[medal.metal] : name;
  const label = medal ? t('medal', { metal: title, name }) : title;
  const Status = badge.locked ? LockKeyhole : Check;
  const xp = medal ? t('xp', { count: medal.xp }) : '';
  const caption = [
    t('inspect', { name: label }),
    xp,
    signedIn && (badge.locked ? t('locked') : t('collected')),
  ]
    .filter(Boolean)
    .join(' · ');
  const subtitle = medal
    ? t('medal', { metal: title, name: medal.xp ? xp : t('registration') })
    : hidden
      ? t('secrets')
      : labels[badge.rarity];
  return (
    <Dialog.Root>
      <Dialog.Trigger className={styles.inspect} aria-label={caption}>
        <span className={styles.object}>
          <BadgeArt code={code} />
          {signedIn && !hidden && (
            <span className={styles.stamp} data-earned={!badge.locked}>
              <Status aria-hidden size={14} />
            </span>
          )}
        </span>
        {medal && (
          <span className={styles.caption}>
            <strong>{title}</strong>
            <span>{xp}</span>
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.viewer}>
          <Dialog.Close className={styles.close} aria-label={t('close')}>
            <X aria-hidden size={22} />
          </Dialog.Close>
          <BadgeArt code={code} large />
          <span className={styles.kicker}>{subtitle}</span>
          <Dialog.Title>{name}</Dialog.Title>
          <Dialog.Description>
            {hidden ? t('secretDescription') : badge.description}
          </Dialog.Description>
          {signedIn ? (
            <AwardProgress badge={badge} />
          ) : (
            <PageLink
              className="pill-button pill-button--outline"
              href={`/${locale}/auth/login?returnTo=${encodeURIComponent('/' + locale + '/fans/badges')}`}
            >
              {t('signIn')}
            </PageLink>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
