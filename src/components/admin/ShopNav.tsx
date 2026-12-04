'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import Link from 'next/link';

import { isEditor } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { shopAdminCopy } from '@/modules/shop/admin-copy';

export function ShopNav() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  if (!isEditor(user)) return null;
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  return (
    <Link className="nav__link" href="/admin/shop">
      {shopAdminCopy[locale].title}
    </Link>
  );
}
