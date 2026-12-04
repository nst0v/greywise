'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import Link from 'next/link';

import { isEditor } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { analyticsCopy } from '@/modules/analytics/copy';

export function AnalyticsNav() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  if (!isEditor(user)) return null;
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const copy = analyticsCopy(locale);
  return (
    <Link className="nav__link" href="/admin/analytics">
      {copy.title}
    </Link>
  );
}
