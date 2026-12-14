'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pin, PinOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { awardCollections } from '@/modules/badges/presentation';
import { xpExamples } from '@/modules/badges/xp';

import { badgeRequest } from './api';
import styles from './awards.module.css';
import { AwardProgress, BadgeViewer } from './BadgeViewer';
import { LeaderboardPrivacy } from './LeaderboardPrivacy';
import { LevelProgress } from './Level';
import { PinnedAwards } from './PinnedAwards';

import type { BadgeState, BadgeView } from '@/modules/badges/types';

export function BadgeCatalog({ badges, state }: { badges: BadgeView[]; state: BadgeState | null }) {
  const t = useTranslations('badges');
  const { medals, accessories, club, secrets } = awardCollections(badges);
  const groups = [
    { key: 'club', items: club },
    { key: 'secrets', items: secrets },
  ] as const;
  const [pinned, setPinned] = useState(state?.pinned ?? []);
  const [saved, setSaved] = useState(pinned);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (ids: number[]) => badgeRequest('pins', { ids }),
    onSuccess: (_, ids) => {
      setSaved(ids);
      return client.invalidateQueries({ queryKey: ['badges'] });
    },
  });
  const dirty = saved.join() !== pinned.join();
  const { isSuccess, reset } = save;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(reset, 3000);
    return () => clearTimeout(timer);
  }, [isSuccess, reset]);
  function reorder(from: number, to: number) {
    setPinned((ids) => {
      const next = [...ids];
      const moved = next.splice(from, 1)[0];
      if (moved !== undefined) next.splice(to, 0, moved);
      return next;
    });
  }
  function pinButton(badge: BadgeView) {
    const id = badge.awardId;
    if (!state || id === null || badge.locked) return null;
    const active = pinned.includes(id);
    const Icon = active ? PinOff : Pin;
    const label = active ? t('unpin') : t('pin');
    return (
      <button
        type="button"
        className={styles.pin}
        aria-label={`${label} · ${badge.title}`}
        aria-pressed={active}
        disabled={save.isPending || (!active && pinned.length >= 3)}
        onClick={() =>
          setPinned((ids) => (active ? ids.filter((value) => value !== id) : [...ids, id]))
        }
      >
        <Icon size={15} aria-hidden />
        <span>{label}</span>
      </button>
    );
  }
  function renderAward(badge: BadgeView) {
    const hidden = badge.secret && badge.locked;
    return (
      <article key={badge.id} className={styles.item}>
        <BadgeViewer badge={badge} signedIn={Boolean(state)} />
        <div className={styles.info}>
          <h3>{hidden ? t('secret') : badge.title || t('unnamed')}</h3>
          <p>{hidden ? t('secretDescription') : badge.description}</p>
          {state && (badge.locked ? <AwardProgress badge={badge} /> : pinButton(badge))}
        </div>
      </article>
    );
  }

  return (
    <>
      {!badges.length && <p>{t('empty')}</p>}
      {medals.length > 0 && (
        <section className={styles.band} id="medals">
          <div className={styles.level}>
            <h2>{t('medals')}</h2>
            <p>{t('intro', xpExamples)}</p>
            {state && <LevelProgress xp={state.xp} t={t} />}
          </div>
          <ol className={styles.medals}>
            {medals.map((medal) => (
              <li key={medal.badge.id}>
                <BadgeViewer badge={medal.badge} signedIn={Boolean(state)} medal={medal} />
                {pinButton(medal.badge)}
              </li>
            ))}
          </ol>
        </section>
      )}
      {accessories.length > 0 && (
        <section className={styles.collection} id="fashion">
          <h2>{t('fashion')}</h2>
          <p>{t('fashionHint')}</p>
          <div className={styles.fashion}>{accessories.map(renderAward)}</div>
        </section>
      )}
      {groups.map(
        ({ key, items }) =>
          items.length > 0 && (
            <section key={key} className={styles.collection}>
              <h2>{t(key)}</h2>
              <div className={styles.keepsakes}>{items.map(renderAward)}</div>
            </section>
          ),
      )}
      {state && (
        <section id="showcase" className={styles.collection}>
          <h2>{t('showcase')}</h2>
          <p>{t('showcaseHint')}</p>
          <PinnedAwards pinned={pinned} badges={badges} reorder={reorder} />
          <LeaderboardPrivacy optOut={state.leaderboardOptOut} />
        </section>
      )}
      {state && (dirty || save.isPending || save.isSuccess) && (
        <div className={styles.save}>
          {dirty || save.isPending ? (
            <>
              <a href="#showcase">{t('selected', { count: pinned.length })}</a>
              <button
                className="pill-button pill-button--ink"
                onClick={() => save.mutate(pinned)}
                disabled={save.isPending}
              >
                {save.isPending ? t('loading') : t('save')}
              </button>
              {save.isError && <p role="alert">{t('error')}</p>}
            </>
          ) : (
            <p role="status">{t('saved')}</p>
          )}
        </div>
      )}
    </>
  );
}
