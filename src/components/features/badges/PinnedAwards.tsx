'use client';

import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import awards from './awards.module.css';
import { BadgeArt } from './BadgeArt';
import styles from './badges.module.css';

import type { BadgeView } from '@/modules/badges/types';

export function PinnedAwards({
  badges,
  pinned,
  reorder,
}: {
  badges: BadgeView[];
  pinned: number[];
  reorder: (from: number, to: number) => void;
}) {
  const t = useTranslations('badges');
  const [dragged, setDragged] = useState<number | null>(null);
  return (
    <ol className={awards.pins}>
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
              aria-label={`${t('arrange')}: ${badge.title}`}
              onPointerDown={(event) => {
                setDragged(index);
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                const drop = document
                  .elementFromPoint(event.clientX, event.clientY)
                  ?.closest('[data-award-index]');
                const target = Number(drop?.getAttribute('data-award-index'));
                if (dragged !== null && drop && Number.isInteger(target)) reorder(dragged, target);
                setDragged(null);
              }}
              onPointerCancel={() => setDragged(null)}
            >
              <GripVertical size={18} aria-hidden="true" />
            </button>
            <BadgeArt code={badge.code} />
            <strong>{badge.title}</strong>
            <button
              type="button"
              className={styles.button}
              aria-label={`${t('moveEarlier')}: ${badge.title}`}
              disabled={index === 0}
              onClick={() => reorder(index, index - 1)}
            >
              <ArrowUp size={17} aria-hidden />
            </button>
            <button
              type="button"
              className={styles.button}
              aria-label={`${t('moveLater')}: ${badge.title}`}
              disabled={index === pinned.length - 1}
              onClick={() => reorder(index, index + 1)}
            >
              <ArrowDown size={17} aria-hidden />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
