import { headers } from 'next/headers';
import { parseCookies } from 'payload';

import { SupportControls } from './SupportControls';

import type { Locale } from '@/i18n/config';

export async function SupportBanner({ locale }: { locale: Locale }) {
  const cookies = parseCookies(new Headers(await headers()));
  return cookies.has('greywiese-support-restore') ? (
    <SupportControls locale={locale} banner />
  ) : null;
}
