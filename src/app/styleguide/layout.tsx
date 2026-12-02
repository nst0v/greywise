import { headers } from 'next/headers';

import LocaleLayout from '@/app/[locale]/layout';
import { defaultLocale, isLocale } from '@/i18n/config';

import type { ReactNode } from 'react';

export default async function DeveloperLayout({ children }: { children: ReactNode }) {
  const requestedLocale = (await headers()).get('x-styleguide-locale');
  const locale = requestedLocale && isLocale(requestedLocale) ? requestedLocale : defaultLocale;
  return <LocaleLayout params={Promise.resolve({ locale })}>{children}</LocaleLayout>;
}
