import LocaleLayout from '@/app/[locale]/layout';
import { defaultLocale } from '@/i18n/config';

import type { ReactNode } from 'react';

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return (
    <LocaleLayout params={Promise.resolve({ locale: defaultLocale })}>{children}</LocaleLayout>
  );
}
