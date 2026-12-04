'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { PillButton } from '@/components/ui/primitives';

import { postShopAction } from './api';
import { shopError } from './labels';
import styles from './shop.module.css';

import type { Currency, Locale } from '@/i18n/config';

export function QuickAdd({
  productId,
  sku,
  currency,
  locale,
}: {
  productId: number;
  sku: string;
  currency: Currency;
  locale: Locale;
}) {
  const t = useTranslations('shop');
  const mutation = useMutation({
    mutationFn: () =>
      postShopAction('cart', { productId, sku, qty: 1, currency, locale, operation: 'add' }),
  });
  return (
    <div className={styles.quickAdd}>
      <PillButton variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        {mutation.isPending ? t('loading') : mutation.isSuccess ? t('added') : t('quickAdd')}
      </PillButton>
      {mutation.isSuccess ? (
        <PillButton href={`/${locale}/shop/cart`}>{t('cart')}</PillButton>
      ) : null}
      {mutation.isError ? <p role="alert">{shopError(t, mutation.error)}</p> : null}
    </div>
  );
}

export function CancelOrder({ id }: { id: number }) {
  const t = useTranslations('shop');
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: () => postShopAction('cancel', { orderId: id }),
    onSuccess: () => router.refresh(),
  });
  return (
    <div className={styles.panel}>
      <p>{t('cancelNotice')}</p>
      <PillButton variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        {mutation.isPending ? t('loading') : t('cancel')}
      </PillButton>
      {mutation.isError ? <p role="alert">{shopError(t, mutation.error)}</p> : null}
      {mutation.isSuccess ? <p role="status">{t('canceledNotice')}</p> : null}
    </div>
  );
}

export function RefreshOrder() {
  const t = useTranslations('shop');
  const router = useRouter();
  return (
    <PillButton variant="outline" onClick={() => router.refresh()}>
      {t('refresh')}
    </PillButton>
  );
}
