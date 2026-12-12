import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/primitives';

export default async function Loading() {
  const t = await getTranslations('polls');
  return (
    <main id="main-content" className="section-shell">
      <Skeleton variant="card" label={t('load')} />
    </main>
  );
}
