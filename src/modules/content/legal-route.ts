import { notFound } from 'next/navigation';

import { isLocale } from '@/i18n/config';

import { legalDocuments } from './legal-registry';

export function resolveLegalRoute(params: { locale: string; document: string }) {
  const document = legalDocuments.find(({ path }) => path === `/legal/${params.document}`)?.key;
  if (!isLocale(params.locale) || !document) notFound();
  return { locale: params.locale, document };
}
