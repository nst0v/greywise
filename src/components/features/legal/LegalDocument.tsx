import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';

import { RichText } from '@/components/features/content/RichText';
import { StructuredData } from '@/components/features/StructuredData';
import { getCatalog } from '@/i18n/messages';
import { getLegalDocument, legalPaths } from '@/modules/content/legal';
import { contentCopy } from '@/modules/public-content/copy';
import { editorialDocument } from '@/modules/public-content/sanitize';
import { pageJsonLd } from '@/modules/seo/metadata';

import type { Locale } from '@/i18n/config';
import type { LegalDocumentKey } from '@/modules/content/legal-registry';

export async function LegalDocument({
  locale,
  document,
}: {
  locale: Locale;
  document: LegalDocumentKey;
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
      <RichText value={editorialDocument(page.body)} locale={locale} copy={contentCopy(locale)} />
      <StructuredData
        json={pageJsonLd({
          locale,
          pathname: legalPaths[document],
          title: page.title,
          description: page.seoDescription || '',
        })}
      />
    </main>
  );
}
