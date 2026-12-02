import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DesignShowcase } from '@/components/templates/design-showcase';
import { getDesignTranslator } from '@/components/templates/portal-samples';
import { getCommonMessages } from '@/i18n/common';
import { localeConfig } from '@/i18n/config';
import { env } from '@/lib/env';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string | string[] }>;
}) {
  const { locale: requested } = await searchParams;
  const locale = requested === 'uk' ? 'uk' : 'ru';
  const t = await getDesignTranslator(locale);
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function DeveloperStyleguide({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string | string[] }>;
}) {
  if (env.NODE_ENV !== 'development') notFound();
  const { locale: requested } = await searchParams;
  const locale = requested === 'uk' ? 'uk' : 'ru';
  const messages = getCommonMessages(locale);
  return (
    <>
      <nav className="design-language-nav" aria-label={messages.localeSwitcher.label}>
        <Link
          href="/styleguide?locale=ru"
          lang="ru"
          aria-current={locale === 'ru' ? 'page' : undefined}
        >
          {localeConfig.ru.short}
        </Link>
        <Link
          href="/styleguide?locale=uk"
          lang="uk"
          aria-current={locale === 'uk' ? 'page' : undefined}
        >
          {localeConfig.uk.short}
        </Link>
      </nav>
      <main id="main-content">
        <DesignShowcase key={locale} locale={locale} />
      </main>
    </>
  );
}
