'use client';

import { Check, Circle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { PageLink as NextLink } from '@/components/ui/page-link';

import styles from './badges.module.css';
import { badgeLabels } from './labels';

import type { ChecklistItem } from '@/modules/badges/types';

export function Checklist({ items }: { items: ChecklistItem[] }) {
  const t = useTranslations('badges');
  const labels = badgeLabels(t);
  const current = items.filter((item) => item.complete).length;
  return (
    <section className={styles.checklist}>
      <h2>{t('checklist')}</h2>
      <p>{t('checklistProgress', { current, target: items.length })}</p>
      <progress
        className={styles.progress}
        value={current}
        max={items.length}
        aria-label={t('checklist')}
      />
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key}>
            <span aria-hidden="true">
              {item.complete ? <Check size={16} /> : <Circle size={16} />}
            </span>
            <NextLink className={item.complete ? styles.done : undefined} href={item.href}>
              {labels[item.key]}
            </NextLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
