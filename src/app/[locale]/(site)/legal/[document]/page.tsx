import { NextIntlClientProvider } from 'next-intl';

import { CopyrightForm } from '@/components/features/legal/CopyrightForm';
import { LegalDocument } from '@/components/features/legal/LegalDocument';
import { portal } from '@/config/portal';
import { loadNamespace } from '@/i18n/messages';
import { legalMetadata } from '@/modules/content/legal';
import { resolveLegalRoute } from '@/modules/content/legal-route';

type LegalPageProps = { params: Promise<{ locale: string; document: string }> };
export async function generateMetadata({ params }: LegalPageProps) {
  const { locale, document } = resolveLegalRoute(await params);
  return legalMetadata(document, locale);
}
export default async function LegalPage({ params }: LegalPageProps) {
  const { locale, document } = resolveLegalRoute(await params);
  const page = <LegalDocument locale={locale} document={document} />;
  if (document !== 'copyright') return page;
  const legal = await loadNamespace(locale, 'legal');
  return (
    <>
      {page}
      <NextIntlClientProvider messages={{ legal }}>
        <CopyrightForm locale={locale} enabled={portal.legal.copyrightSubmissions} />
      </NextIntlClientProvider>
    </>
  );
}
