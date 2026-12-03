import { useTranslations } from 'next-intl';

export function PaymentStatus({ status }: { status: string }) {
  const t = useTranslations('payments');
  const labels: Record<string, string> = {
    pending: t('status.pending'),
    active: t('status.active'),
    pastDue: t('status.pastDue'),
    canceled: t('status.canceled'),
    expired: t('status.expired'),
    succeeded: t('status.succeeded'),
    failed: t('status.failed'),
    refunded: t('status.refunded'),
  };
  return <span>{labels[status] ?? t('loading')}</span>;
}
