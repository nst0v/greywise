'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { browserVisitState, saveVisitState } from '@/modules/presentation/visits';

import styles from './directory.module.css';

import type { ForumViewer } from '@/modules/forum/types';

export function FirstPostHint({
  viewer,
  login,
  compose,
}: {
  viewer?: ForumViewer;
  login: string;
  compose: () => void;
}) {
  const t = useTranslations('presentation');
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => setDismissed(browserVisitState().firstPostDismissed), []);
  if (!viewer || (viewer.id && !viewer.canPost) || dismissed) return null;
  function dismiss() {
    saveVisitState({ ...browserVisitState(), firstPostDismissed: true });
    setDismissed(true);
  }
  return (
    <details className={styles.idea}>
      <summary>{t('firstPostTitle')}</summary>
      <p>{t('firstPostText')}</p>
      {viewer.canPost ? (
        <PillButton
          onClick={() => {
            dismiss();
            compose();
          }}
        >
          {t('firstPostAction')}
        </PillButton>
      ) : (
        <PillButton href={login} onClick={dismiss}>
          {t('firstPostAction')}
        </PillButton>
      )}
      <button type="button" className="text-button" onClick={dismiss}>
        {t('dismiss')}
      </button>
    </details>
  );
}
