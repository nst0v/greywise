import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/primitives';

export default async function Loading() {
  const t = await getTranslations('shop');
  return (
    <main id="main-content">
      <Skeleton variant="card" label={t('loading')} />
    </main>
  );
}
