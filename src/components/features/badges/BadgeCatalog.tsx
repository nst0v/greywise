'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { badgeRequest } from './api';
import { BadgeArt } from './BadgeArt';
import styles from './badges.module.css';
import { badgeLabels } from './labels';
import { LeaderboardPrivacy } from './LeaderboardPrivacy';
import { LevelProgress } from './Level';

import type { BadgeState, BadgeView } from '@/modules/badges/types';

const rarities = ['common', 'rare', 'epic', 'legendary'] as const;
export function BadgeCatalog({ badges, state }: { badges: BadgeView[]; state: BadgeState | null }) {
  const t = useTranslations('badges');
  const labels = badgeLabels(t);
  const [pinned, setPinned] = useState(state?.pinned ?? []);
  const [dragged, setDragged] = useState<number | null>(null);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => badgeRequest('pins', { ids: pinned }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['badges'] }),
  });
  const reorder = (from: number, to: number) =>
    setPinned((ids) => {
      const next = [...ids];
      const moved = next.splice(from, 1)[0];
      if (moved !== undefined) next.splice(to, 0, moved);
      return next;
    });
  return (
    <>
      {state && (
        <section className={styles.section}>
          <LevelProgress xp={state.xp} t={t} />
          <h2>{t('showcase')}</h2>
          <p>{t('showcaseHint')}</p>
          <ol className={styles.list}>
            {pinned.map((id, index) => {
              const badge = badges.find((item) => item.awardId === id);
              if (!badge) return null;
              return (
                // Keyboard users reorder with the adjacent arrow buttons.
                // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
                <li
                  key={id}
                  data-award-index={index}
                  draggable
                  onDragStart={() => setDragged(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragged !== null) reorder(dragged, index);
                    setDragged(null);
                  }}
                >
                  <button
                    type="button"
                    className={`${styles.button} ${styles.dragHandle}`}
                    aria-label={`${t('showcaseHint')}: ${badge.title}`}
                    onPointerDown={(event) => {
                      setDragged(index);
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerUp={(event) => {
                      const drop = document
                        .elementFromPoint(event.clientX, event.clientY)
                        ?.closest('[data-award-index]');
                      const target = Number(drop?.getAttribute('data-award-index'));
                      if (dragged !== null && drop && Number.isInteger(target))
                        reorder(dragged, target);
                      setDragged(null);
                    }}
                    onPointerCancel={() => setDragged(null)}
                  >
                    <GripVertical size={18} aria-hidden="true" />
                  </button>
                  <BadgeArt code={badge.code} rarity={badge.rarity} />
                  <strong>{badge.title}</strong>
                  <button
                    type="button"
                    className={styles.button}
                    aria-label={`${t('moveEarlier')}: ${badge.title}`}
                    disabled={index === 0}
                    onClick={() => reorder(index, index - 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={styles.button}
                    aria-label={`${t('moveLater')}: ${badge.title}`}
                    disabled={index === pinned.length - 1}
                    onClick={() => reorder(index, index + 1)}
                  >
                    ↓
                  </button>
                </li>
              );
            })}
          </ol>
          <button className={styles.button} onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? t('loading') : t('save')}
          </button>
          {save.isSuccess && <p role="status">{t('saved')}</p>}
          {save.isError && <p role="alert">{t('error')}</p>}
          <LeaderboardPrivacy optOut={state.leaderboardOptOut} />
        </section>
      )}
      {!badges.length && <p>{t('empty')}</p>}
      {rarities.map((rarity) => (
        <section key={rarity} className={styles.section}>
          <h2>{labels[rarity]}</h2>
          <div className={styles.grid}>
            {badges
              .filter((badge) => badge.rarity === rarity)
              .map((badge) => (
                <article key={badge.id} className={styles.badge}>
                  <BadgeArt code={badge.code} rarity={rarity} locked={badge.locked} />
                  <div>
                    <h3>
                      {badge.secret && badge.locked ? t('secret') : badge.title || t('unnamed')}
                    </h3>
                    <p>
                      {badge.secret && badge.locked ? t('secretDescription') : badge.description}
                    </p>
                    {badge.locked && <small>{t('locked')}</small>}
                    {badge.progress && (
                      <>
                        <progress
                          className={styles.progress}
                          value={badge.progress.current}
                          max={badge.progress.target}
                          aria-label={t('progress', badge.progress)}
                        />
                        <small>{t('progress', badge.progress)}</small>
                      </>
                    )}
                    {state && badge.awardId !== null && (
                      <button
                        className={styles.button}
                        disabled={!pinned.includes(badge.awardId) && pinned.length >= 3}
                        aria-pressed={pinned.includes(badge.awardId)}
                        onClick={() => {
                          const id = badge.awardId;
                          if (id !== null)
                            setPinned((ids) =>
                              ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
                            );
                        }}
                      >
                        {pinned.includes(badge.awardId) ? t('unpin') : t('pin')}
                      </button>
                    )}
                  </div>
                </article>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
