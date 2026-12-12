import { getTranslations } from 'next-intl/server';

import { demoNotice } from '@/modules/demo/copy';
import { isDemoSite } from '@/modules/demo/status';

import type { Locale } from '@/i18n/config';

export async function DemoNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'site' });
  return (await isDemoSite()) ? (
    <aside className="demo-notice" aria-label={t('demoLabel')} data-testid="demo-notice">
      {demoNotice[locale]}
    </aside>
  ) : null;
}
