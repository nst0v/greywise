import 'server-only';

import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';

import type { Locale } from '@/i18n/config';

export const getSiteSettings = cache(async (locale: Locale) => {
  const payload = await getPayloadClient();
  return payload.findGlobal({
    slug: 'site-settings',
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    depth: 0,
    select: {
      siteTitle: true,
      siteDescription: true,
      announcement: true,
      footerCredit: true,
      telegramUrl: true,
      socialLinks: true,
      contactEmails: true,
      mediaKitNumbers: true,
      audienceDescription: true,
      adFormats: true,
      adCases: true,
      maintenanceMessage: true,
    },
  });
});
