'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import styles from './shop.module.css';

export function DropCountdown({ at, label }: { at: string; label: string }) {
  const t = useTranslations('shop');
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = now === null ? null : Math.max(0, Math.ceil((Date.parse(at) - now) / 1000));
  return (
    <div className={styles.countdown}>
      <span>{left === 0 ? t('dropReady') : label}</span>
      <time dateTime={at} suppressHydrationWarning>
        {left === null
          ? t('loading')
          : t('countdown', {
              days: Math.floor(left / 86400),
              hours: Math.floor((left % 86400) / 3600),
              minutes: Math.floor((left % 3600) / 60),
              seconds: left % 60,
            })}
      </time>
    </div>
  );
}
