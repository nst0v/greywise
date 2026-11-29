import { RichText } from '@payloadcms/richtext-lexical/react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { LocaleAlternatesProvider } from '@/components/features/LocaleAlternatesProvider';
import { isLocale, localeConfig } from '@/i18n/config';
import { getPublicPage } from '@/modules/content/service';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

type PageProps = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const content = await getPublicPage(slug, locale);
  if (!content) notFound();
  const { page, alternates } = content;
  return localizedMetadata({
    locale,
    pathname: `/pages/${encodeURIComponent(slug)}`,
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
    alternates,
  });
}

export default async function EditorialPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const content = await getPublicPage(slug, locale);
  if (!content) notFound();
  const { page, sourceLocale, alternates } = content;
  const t = await getTranslations('content');
  return (
    <LocaleAlternatesProvider alternates={alternates}>
      <main className="home-content" id="main-content">
        {sourceLocale !== locale && (
          <p className="eyebrow" data-original-language={sourceLocale}>
            {t('originalLanguage', { language: localeConfig[sourceLocale].name })}
          </p>
        )}
        <article lang={sourceLocale}>
          <h1>{page.title}</h1>
          <RichText data={page.body} />
        </article>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: pageJsonLd({
              locale: sourceLocale,
              pathname: `/pages/${encodeURIComponent(slug)}`,
              title: page.title,
              description: page.seoDescription || '',
            }),
          }}
        />
      </main>
    </LocaleAlternatesProvider>
  );
}
