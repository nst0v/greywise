import { notFound } from 'next/navigation';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';

import { fontCoverage } from '@/config/font-coverage';
import { isLocale, localeConfig } from '@/i18n/config';
import { env } from '@/lib/env';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || env.NODE_ENV !== 'development') notFound();
  const t = await getTranslations({ locale, namespace: 'styleguide' });
  return localizedMetadata({
    locale,
    pathname: '/styleguide',
    title: t('title'),
    description: t('description'),
  });
}

export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || env.NODE_ENV !== 'development') notFound();
  setRequestLocale(locale);
  const t = await getTranslations('styleguide');
  const format = await getFormatter();
  return (
    <main className="home-content" id="main-content">
      <h1>{t('title')}</h1>
      <p className="intro">{t('description')}</p>
      <section aria-label={t('bodyFont')}>
        <h2>{t('bodyFont')}</h2>
        <p data-font-coverage="body">{t('coverage', { alphabet: fontCoverage })}</p>
      </section>
      <section className="font-ui" aria-label={t('interfaceFont')}>
        <h2>{t('interfaceFont')}</h2>
        <p data-font-coverage="ui">{t('coverage', { alphabet: fontCoverage })}</p>
      </section>
      <p>{t('count', { count: 22 })}</p>
      <p>
        {t('dateLabel', {
          value: format.dateTime(new Date('2026-01-21T12:00:00Z'), { dateStyle: 'long' }),
        })}
      </p>
      <p>{t('numberLabel', { value: format.number(12345.5) })}</p>
      <p>
        {t('priceLabel', {
          value: format.number(1250, {
            style: 'currency',
            currency: localeConfig[locale].currency,
          }),
        })}
      </p>
      <p>
        {t('relativeLabel', {
          value: format.relativeTime(
            new Date('2026-01-21T12:00:00Z'),
            new Date('2026-01-22T12:00:00Z'),
          ),
        })}
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: pageJsonLd({
            locale,
            pathname: '/styleguide',
            title: t('title'),
            description: t('description'),
          }),
        }}
      />
    </main>
  );
}
