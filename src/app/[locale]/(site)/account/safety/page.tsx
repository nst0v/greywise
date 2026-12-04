import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { SafetyCenter } from '@/components/features/safety/center';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { requireUser, AuthError } from '@/modules/auth/guards';

export const metadata = { robots: { index: false, follow: false } };
export default async function SafetyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || !isEnabled('account')) notFound();
  await requireUser(new Headers(await headers())).catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
    throw error;
  });
  return <SafetyCenter locale={locale} />;
}
