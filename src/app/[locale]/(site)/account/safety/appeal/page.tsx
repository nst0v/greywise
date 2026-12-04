import { notFound } from 'next/navigation';

import { TokenAppeal } from '@/components/features/safety/token-appeal';
import { isLocale } from '@/i18n/config';

export const metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default async function AppealPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { token } = await searchParams;
  return <TokenAppeal locale={locale} token={token?.slice(0, 2048) ?? ''} />;
}
