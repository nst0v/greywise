import { PaymentPage, type PaymentPageProps } from '@/components/features/payments/page';

export { generateMetadata } from '../vip/page';

export const dynamic = 'force-dynamic';

export default function Page(props: PaymentPageProps) {
  return <PaymentPage {...props} mode="pricing" />;
}
