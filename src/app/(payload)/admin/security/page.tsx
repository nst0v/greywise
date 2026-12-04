import { headers } from 'next/headers';

import { StaffLogin } from '@/components/admin/StaffLogin';
import { SupportBanner } from '@/components/admin/SupportBanner';
import { isLocale } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';
import { secondFactorDetails } from '@/modules/admin-safety/second-factor';
import { AuthError } from '@/modules/auth/errors';

export const dynamic = 'force-dynamic';
export default async function SecondFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const { locale: selected } = await searchParams;
  const locale = selected && isLocale(selected) ? selected : 'ru';
  try {
    const challenge = await secondFactorDetails(
      await getPayloadClient(),
      new Headers(await headers()),
    );
    return (
      <>
        <SupportBanner locale={locale} />
        <StaffLogin locale={locale} challenge={challenge} />
      </>
    );
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    return (
      <>
        <SupportBanner locale={locale} />
        <StaffLogin locale={locale} expired />
      </>
    );
  }
}
