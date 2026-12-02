import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Breadcrumbs } from '@/components/features/Breadcrumbs';
import { isLocale } from '@/i18n/config';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'about' });
  return localizedMetadata({
    locale,
    pathname: '/about',
    title: t('title'),
    description: t('description'),
  });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('about');
  return (
    <main className="home-content" id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: pageJsonLd({
            locale,
            pathname: '/about',
            schema: 'AboutPage',
            title: t('title'),
            description: t('description'),
          }),
        }}
      />
      <Breadcrumbs locale={locale} route="about" />
      <h1>{t('title')}</h1>
      <p className="intro">{t('description')}</p>
      <p>{t('body')}</p>
    </main>
  );
}
