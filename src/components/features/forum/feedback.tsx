'use client';

import { useTranslations } from 'next-intl';

import { EmptyState, ErrorState } from '@/components/ui/primitives';

import styles from './forum.module.css';

export function ForumLoading() {
  const t = useTranslations('forum');
  return (
    <p className={styles.status} role="status">
      {t('loading')}
    </p>
  );
}
export function ForumError({ retry }: { retry: () => unknown }) {
  const t = useTranslations('forum');
  return (
    <ErrorState
      title={t('error')}
      description={t('errorBody')}
      action={
        <button className={styles.button} type="button" onClick={() => void retry()}>
          {t('retry')}
        </button>
      }
    />
  );
}
export function ForumEmpty({ search = false }: { search?: boolean }) {
  const t = useTranslations('forum');
  return (
    <EmptyState
      title={search ? t('noResults') : t('empty')}
      description={search ? t('noResultsBody') : t('emptyBody')}
    />
  );
}
