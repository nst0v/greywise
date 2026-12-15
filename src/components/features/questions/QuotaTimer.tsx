import { Clock3 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { questionCountdown } from '@/modules/questions/countdown';

import styles from './questions.module.css';

function subscribe(tick: () => void) {
  const interval = window.setInterval(tick, 1000);
  document.addEventListener('visibilitychange', tick);
  return () => {
    window.clearInterval(interval);
    document.removeEventListener('visibilitychange', tick);
  };
}

const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;

export function QuotaTimer({ next }: { next: string }) {
  const t = useTranslations('questions');
  const now = useSyncExternalStore(subscribe, currentSecond, () => null);
  return (
    <div className={`surface-olive ${styles.locked}`}>
      <span id="question-reset">{t('reset')}</span>
      <div role="timer" aria-labelledby="question-reset">
        <Clock3 size={20} aria-hidden />
        <span>{now !== null && questionCountdown(next, now)}</span>
      </div>
    </div>
  );
}
