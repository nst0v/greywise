import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { isLocale } from '@/i18n/config';
import { pageJsonLd } from '@/modules/seo/metadata';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('home');

  return (
    <main className="home-content" id="main-content">
      <p className="eyebrow">{t('eyebrow')}</p>
      <h1>{t('title')}</h1>
      <p className="intro">{t('description')}</p>
      <p className="status-label">{t('status')}</p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: pageJsonLd({
            locale,
            pathname: '/',
            title: t('title'),
            description: t('description'),
          }),
        }}
      />
    </main>
  );
}
