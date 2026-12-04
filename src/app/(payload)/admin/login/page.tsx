import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { StaffLogin } from '@/components/admin/StaffLogin';
import { SupportBanner } from '@/components/admin/SupportBanner';
import { isLocale } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';

export const dynamic = 'force-dynamic';
export default async function StaffLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const { locale: selected } = await searchParams;
  const locale = selected && isLocale(selected) ? selected : 'ru';
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: new Headers(await headers()) });
  if (user && user.roles.some((role) => ['artist', 'admin', 'moderator'].includes(role)))
    redirect('/admin');
  return (
    <>
      <SupportBanner locale={locale} />
      <StaffLogin locale={locale} />
    </>
  );
}
