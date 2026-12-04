'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import Link from 'next/link';

import { isAdmin } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { adminSafetyCopy } from '@/modules/admin-safety/copy';

export function SecurityNav() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  if (!isAdmin(user)) return null;
  return (
    <Link className="nav__link" href="/admin/support">
      {adminSafetyCopy[isLocale(i18n.language) ? i18n.language : defaultLocale].security}
    </Link>
  );
}
