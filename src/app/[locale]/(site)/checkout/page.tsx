import { PaymentPage, type PaymentPageProps } from '@/components/features/payments/page';

export const metadata = { robots: { index: false, follow: false } };

export const dynamic = 'force-dynamic';

export default function Page(props: PaymentPageProps) {
  return <PaymentPage {...props} mode="checkout" />;
}
