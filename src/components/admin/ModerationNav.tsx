'use client';

import { useTranslation } from '@payloadcms/ui';
import Link from 'next/link';

import { defaultLocale, isLocale } from '@/i18n/config';

import { moderationCopy } from './ModerationCopy';

export function ModerationNav() {
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  return (
    <Link className="nav__link" href="/admin/moderation">
      {moderationCopy[locale].title}
    </Link>
  );
}
