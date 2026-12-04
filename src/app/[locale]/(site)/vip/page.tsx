import { notFound } from 'next/navigation';

import { PaymentPage, type PaymentPageProps } from '@/components/features/payments/page';
import { isLocale } from '@/i18n/config';
import { localizedMetadata } from '@/modules/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PaymentPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return localizedMetadata({ locale, pathname: '/vip' });
}

export default function Page(props: PaymentPageProps) {
  return <PaymentPage {...props} mode="pricing" />;
}
