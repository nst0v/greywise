import { getTranslations } from 'next-intl/server';

import { getPayloadClient } from '@/lib/payload';
import { demoNotice } from '@/modules/demo/copy';

import type { Locale } from '@/i18n/config';

export async function DemoNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'site' });
  const payload = await getPayloadClient();
  const result = await payload.count({
    collection: 'users',
    overrideAccess: true,
    where: { demo: { equals: true } },
  });
  return result.totalDocs ? (
    <aside className="demo-notice" aria-label={t('demoLabel')} data-testid="demo-notice">
      {demoNotice[locale]}
    </aside>
  ) : null;
}
