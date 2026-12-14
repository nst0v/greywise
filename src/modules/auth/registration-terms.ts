import 'server-only';

import { legalPaths } from '@/modules/content/legal';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

// Identify the short notices independently from editorial documents. Never
// record acceptance of an unpublished page or show its private draft.
export const signupNoticeVersion = 'signup-2026-12-14';

export async function getRegistrationTerms(payload: Payload, locale: Locale) {
  const pages = await payload.find({
    collection: 'pages',
    overrideAccess: false,
    locale,
    fallbackLocale: false,
    depth: 0,
    limit: 2,
    select: { key: true, documentVersion: true, title: true, body: true },
    where: {
      and: [
        { key: { in: ['personal-data-consent', 'community-rules'] } },
        { status: { equals: 'published' } },
      ],
    },
  });
  const version = (key: string) =>
    pages.docs.find((page) => page.key === key && page.title && page.body)?.documentVersion;
  const data = version('personal-data-consent');
  const rules = version('community-rules');
  const base = '/' + locale;
  return {
    personalData:
      base + (data ? legalPaths['personal-data-consent'] : '/auth/register?notice=privacy'),
    rules: base + (rules ? legalPaths['community-rules'] : '/auth/register?notice=rules'),
    consentPdVersion: data || signupNoticeVersion,
    consentRulesVersion: rules || signupNoticeVersion,
  };
}
