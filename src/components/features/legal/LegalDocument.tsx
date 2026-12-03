import { RichText } from '@payloadcms/richtext-lexical/react';
import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';

import { getCatalog } from '@/i18n/messages';
import { getLegalDocument } from '@/modules/content/legal';

import type { Locale } from '@/i18n/config';

export async function LegalDocument({
  locale,
  document,
}: {
  locale: Locale;
  document: 'personal-data-consent' | 'community-rules';
}) {
  const page = await getLegalDocument(document, locale);
  if (!page) notFound();
  const messages = await getCatalog(locale, ['legal']);
  const t = createTranslator({ locale, messages, namespace: 'legal' });
  return (
    <main className="home-content" id="main-content">
      <h1>{page.title}</h1>
      <p>{t('version', { version: page.documentVersion ?? '' })}</p>
      {page.lawyerReviewRequired && <p role="note">{t('review')}</p>}
      <RichText data={page.body} />
    </main>
  );
}
