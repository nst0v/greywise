'use client';

import { useQuery } from '@tanstack/react-query';
import { Clapperboard, MapPin, Ticket, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { badgeRequest } from './api';
import styles from './hub.module.css';
import { badgeLabels } from './labels';

import type { Locale } from '@/i18n/config';

const keys = ['fans', 'cities', 'videos', 'concerts'] as const;
const icons = { fans: UsersRound, cities: MapPin, videos: Clapperboard, concerts: Ticket };
type Counters = { fans: number; videos: number; cities: number; concerts: number };
export function HubCounters({
  initial,
  locale,
  uploads,
}: {
  initial: Counters;
  locale: Locale;
  uploads: boolean;
}) {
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
    <div className={styles.band}>
      <dl className={styles.counters} aria-label={t('stats')}>
        {keys
          .filter((key) => uploads || key === 'fans' || key === 'concerts')
          .map((key) => {
            const Icon = icons[key];
            return (
              <div key={key}>
                <dt>
                  <Icon aria-hidden />
                  {key === 'cities' ? t('map') : labels[key]}
                </dt>
                <dd>{new Intl.NumberFormat(locale).format(query.data[key])}</dd>
              </div>
            );
          })}
      </dl>
    </div>
  );
}
