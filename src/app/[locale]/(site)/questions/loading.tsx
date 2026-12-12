import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/primitives';

export default async function Loading() {
  const t = await getTranslations('loading');
  return (
    <main className="section-shell" id="main-content">
      <Skeleton variant="card" label={t('label')} />
    </main>
  );
}
