import 'server-only';

import { headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import { defaultLocale, isLocale } from './config';
import { getCatalog, routeNamespaces } from './messages';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = requested && isLocale(requested) ? requested : defaultLocale;
  const pathname = (await headers()).get('x-site-pathname') ?? `/${locale}`;

  return {
    locale,
    messages: await getCatalog(locale, routeNamespaces(pathname)),
    timeZone: 'UTC',
  };
});
