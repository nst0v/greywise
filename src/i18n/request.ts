import 'server-only';

import { getRequestConfig } from 'next-intl/server';

import ru from '@/messages/ru.json';
import uk from '@/messages/uk.json';

import { defaultLocale, isLocale } from './config';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = requested && isLocale(requested) ? requested : defaultLocale;

  return { locale, messages: locale === 'uk' ? uk : ru, timeZone: 'UTC' };
});
