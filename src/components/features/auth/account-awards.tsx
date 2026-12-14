'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Check, LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Tooltip } from 'radix-ui';
import { useRef, useState } from 'react';

import { BadgeArt } from '@/components/features/badges/BadgeArt';
import { badgeStateQuery } from '@/components/features/badges/state-query';
import { PageLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { awardCollections } from '@/modules/badges/presentation';

import styles from './account-awards.module.css';
import ui from './account.module.css';
import { accountRequest } from './api';
import { RequestFeedback } from './feedback';

import type { Locale } from '@/i18n/config';
import type { BadgeView } from '@/modules/badges/types';
import type { FocusEvent } from 'react';

function LockedAward({ badge }: { badge: BadgeView }) {
  const t = useTranslations('auth');
  const awards = useTranslations('badges');
  const [open, setOpen] = useState(false);
  const wasOpen = useRef(false);
  const name = badge.secret ? awards('secret') : badge.title || awards('unnamed');
  const progress = badge.secret ? null : badge.progress;
  const text = progress ? awards('progress', progress) : awards('locked');
  const condition = badge.secret ? awards('secretDescription') : badge.description.trim();
  function openOnFocus(event: FocusEvent<HTMLButtonElement>) {
    const trigger = event.currentTarget;
    if (!trigger.matches(':focus-visible')) return;
    // Focusing an offscreen award scrolls it into view. Radix dismisses on scroll.
    event.preventDefault();
    requestAnimationFrame(() => {
      if (document.activeElement === trigger) setOpen(true);
    });
  }
  return (
    <li className={styles.locked}>
      <Tooltip.Root open={open} onOpenChange={setOpen}>
        <Tooltip.Trigger
          type="button"
          className={styles.inspect}
          onFocus={openOnFocus}
          onPointerDown={() => {
            wasOpen.current = open;
          }}
          onClick={(event) => {
            // Radix normally dismisses on click. A second tap should dismiss the hint.
            event.preventDefault();
            setOpen(event.detail === 0 ? !open : !wasOpen.current);
          }}
        >
          <BadgeArt code={badge.code} />
          <span>{name}</span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            className={`brand-tooltip ${styles.hint}`}
            sideOffset={8}
            collisionPadding={16}
          >
            <strong>{name}</strong>
            {badge.code === 'vip' && <span>{t('vipBadgeHint')}</span>}
            {condition || t('badgeNoHint')}
            <Tooltip.Arrow className="brand-tooltip__arrow" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      <progress
        aria-label={name}
        aria-valuetext={text}
        max={progress?.target ?? 1}
        value={progress?.current ?? 0}
      />
      <span className={styles.value} aria-hidden>
        {!progress && <LockKeyhole size={13} />}
        {text}
      </span>
    </li>
  );
}

export function AccountAwards({
  locale,
  userId,
  active,
}: {
  locale: Locale;
  userId: number;
  active: boolean;
}) {
  const t = useTranslations('auth');
  const badges = useTranslations('badges');
  const client = useQueryClient();
  const state = useQuery({
    ...badgeStateQuery(userId, locale, `/${locale}/account`),
    enabled: active,
  });
  const [draft, setDraft] = useState<number[] | null>(null);
  const save = useMutation({
    mutationFn: (pinnedBadges: number[]) =>
      accountRequest('/api/account/profile', { pinnedBadges }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['badges', 'state', userId] });
      setDraft(null);
    },
  });
  if (!active) return null;
  const loading = badges('loading');
  const error = badges('error');
  if (state.isPending) return <p role="status">{loading}</p>;
  if (state.isError)
    return (
      <div className={ui.column}>
        <p role="alert">{error}</p>
        <PillButton onClick={() => void state.refetch()} disabled={state.isFetching}>
          {t('retryBadges')}
        </PillButton>
      </div>
    );
  const catalog = state.data.badges;
  if (!catalog.length) return <p>{t('noBadges')}</p>;
  const { medals, accessories, club, secrets } = awardCollections(catalog);
  const ordered = [...medals.map(({ badge }) => badge), ...accessories, ...club, ...secrets];
  const earned = ordered.flatMap((badge) =>
    badge.locked || badge.awardId === null ? [] : [{ ...badge, awardId: badge.awardId }],
  );
  const locked = ordered.filter((badge) => badge.locked);
  const total = badges('awards', { current: earned.length, total: catalog.length });
  const unnamed = badges('unnamed');
  const upcoming = badges('locked');
  const selected = (draft ?? state.data.pinned).filter((id) =>
    earned.some(({ awardId }) => awardId === id),
  );
  return (
    <div className={styles.collection}>
      <section>
        <h2>{total}</h2>
        {earned.length > 0 && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!save.isPending) save.mutate(selected);
            }}
            aria-busy={save.isPending}
          >
            <p className={styles.note}>{t('pinnedBadgesHint')}</p>
            <ul className={styles.grid}>
              {earned.map(({ id, awardId, title, code }) => {
                const checked = selected.includes(awardId);
                return (
                  <li key={id}>
                    <label className={styles.earned}>
                      <input
                        className={styles.toggle}
                        type="checkbox"
                        checked={checked}
                        disabled={save.isPending || (!checked && selected.length >= 3)}
                        onChange={() => {
                          save.reset();
                          setDraft(
                            checked
                              ? selected.filter((item) => item !== awardId)
                              : [...selected, awardId],
                          );
                        }}
                      />
                      <BadgeArt code={code} />
                      <span>{title || unnamed}</span>
                      <span className={styles.check} aria-hidden>
                        {checked && <Check size={16} />}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className={ui.save}>
              <PillButton type="submit" disabled={save.isPending}>
                {save.isPending ? t('pending') : t('save')}
              </PillButton>
              <span className={ui.hint} role="status">
                {t('pinCount', { count: selected.length })}
              </span>
              <RequestFeedback error={save.error} success={save.isSuccess} />
            </div>
          </form>
        )}
      </section>
      {locked.length > 0 && (
        <section>
          <h2>{upcoming}</h2>
          <p className={styles.note}>{t('badgeHint')}</p>
          <Tooltip.Provider delayDuration={180}>
            <ul className={styles.grid}>
              {locked.map((badge) => (
                <LockedAward key={badge.id} badge={badge} />
              ))}
            </ul>
          </Tooltip.Provider>
        </section>
      )}
      <PageLink className={ui.link} href={`/${locale}/fans/badges`}>
        <span className="hover-underline">{t('badgeLink')}</span>
        <ArrowUpRight aria-hidden size={18} />
      </PageLink>
    </div>
  );
}
