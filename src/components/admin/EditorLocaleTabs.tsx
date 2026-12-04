'use client';

import { useLocale, useTranslation } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

import { defaultLocale, isLocale, localeConfig, locales } from '@/i18n/config';
import { adminCenterCopy } from '@/modules/admin-center/copy';

export function EditorLocaleTabs() {
  const active = useLocale();
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const path = usePathname();
  const search = useSearchParams();
  const links = locales.map((language) => {
    const query = new URLSearchParams(search);
    query.set('locale', language);
    return { language, href: `${path}?${query}` };
  });
  return (
    <div className="greywiese-admin-editor-locales">
      <nav className="greywiese-admin-languages" aria-label={adminCenterCopy[locale].locales}>
        {links.map(({ language, href }) => (
          <Link
            key={language}
            className="greywiese-admin-button"
            aria-current={active?.code === language ? 'page' : undefined}
            href={href}
          >
            {localeConfig[language].name}
          </Link>
        ))}
      </nav>
      <small>{adminCenterCopy[locale].saveHint}</small>
    </div>
  );
}
