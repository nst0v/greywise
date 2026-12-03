'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { badgeRequest } from './api';
import styles from './badges.module.css';
import { badgeLabels } from './labels';

import type { Locale } from '@/i18n/config';

const keys = ['fans', 'videos', 'cities', 'concerts'] as const;
type Counters = { fans: number; videos: number; cities: number; concerts: number };
export function HubCounters({ initial, locale }: { initial: Counters; locale: Locale }) {
  const t = useTranslations('badges');
  const labels = badgeLabels(t);
  const query = useQuery({
    queryKey: ['badges', 'counters'],
    queryFn: () => badgeRequest<Counters>('counters'),
    initialData: initial,
    refetchInterval: 300000,
    staleTime: 300000,
  });
  return (
    <dl className={styles.counters}>
      {keys.map((key) => (
        <div key={key}>
          <dt>{labels[key]}</dt>
          <dd>{new Intl.NumberFormat(locale).format(query.data[key])}</dd>
        </div>
      ))}
    </dl>
  );
}
