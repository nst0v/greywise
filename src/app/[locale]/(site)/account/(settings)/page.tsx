import { notFound, redirect } from 'next/navigation';

import { isLocale } from '@/i18n/config';
import { contentViewer } from '@/modules/public-content/service';

// The forms stay in the shared layout so changing sections preserves drafts.
export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user } = await contentViewer();
  if (user && !user.onboardingCompletedAt) redirect(`/${locale}/onboarding`);
  return null;
}
