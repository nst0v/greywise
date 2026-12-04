import { RichText } from '@payloadcms/richtext-lexical/react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Breadcrumbs } from '@/components/features/Breadcrumbs';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { ContentLinks } from '@/components/features/ContentLinks';
import { LocaleAlternatesProvider } from '@/components/features/LocaleAlternatesProvider';
import { StructuredData } from '@/components/features/StructuredData';
import { WhatNext } from '@/components/features/WhatNext';
import { isLocale, localeConfig } from '@/i18n/config';
import { getPublicPage } from '@/modules/content/service';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

type PageProps = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const content = await getPublicPage(slug, locale, await headers());
  if (!content) notFound();
  const { page, alternates } = content;
  const metadata = await localizedMetadata({
    locale,
    pathname: alternates[locale],
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
    alternates,
  });
  return page.status === 'draft'
    ? { ...metadata, robots: { index: false, follow: false } }
    : metadata;
}

export default async function EditorialPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const content = await getPublicPage(slug, locale, await headers());
  if (!content) notFound();
  const { page, sourceLocale, alternates, layout } = content;
  const t = await getTranslations('content');
  return (
    <LocaleAlternatesProvider alternates={alternates}>
      <main className="home-content" id="main-content">
        <Breadcrumbs locale={locale} route="home" childTitle={page.title} />
        {sourceLocale !== locale && (
          <p className="eyebrow" data-original-language={sourceLocale}>
            {t('originalLanguage', { language: localeConfig[sourceLocale].name })}
          </p>
        )}
        <article lang={sourceLocale}>
          {!layout.some((block) => block.blockType === 'hero') && <h1>{page.title}</h1>}
          {layout.length ? (
            <PageBlocks blocks={layout} locale={locale} contentScope={`pages:${page.id}`} />
          ) : (
            <RichText data={page.body} />
          )}
        </article>
        <ContentLinks locale={locale} />
        <WhatNext current="home" locale={locale} />
        <StructuredData
          json={pageJsonLd({
            locale,
            inLanguage: sourceLocale,
            pathname: alternates[locale],
            title: page.title,
            description: page.seoDescription || '',
          })}
        />
      </main>
    </LocaleAlternatesProvider>
  );
}
