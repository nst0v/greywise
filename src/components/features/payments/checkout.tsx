'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PillButton } from '@/components/ui/primitives';

import { navigateToCheckout, postPaymentAction } from './api';
import { formatMoney } from './format';
import styles from './payments.module.css';

import type { Locale } from '@/i18n/config';
import type { CheckoutItem } from '@/modules/payments/queries';

export function Checkout({
  item,
  locale,
  giftsEnabled,
}: {
  item: CheckoutItem;
  locale: Locale;
  giftsEnabled: boolean;
}) {
  const t = useTranslations('payments');
  const [key] = useState(() => crypto.randomUUID());
  const [promoCode, setPromoCode] = useState('');
  const [gift, setGift] = useState(false);
  const upgrade = item.upgrade;
  const mutation = useMutation({
    mutationFn: async () => {
      const result = await postPaymentAction('checkout', {
        kind: item.kind,
        productId: item.productId,
        interval: item.interval,
        currency: item.currency,
        locale,
        idempotencyKey: key,
        ...(promoCode.trim() ? { promoCode: promoCode.trim() } : {}),
        ...(item.tariffId ? { tariffId: item.tariffId } : {}),
        ...(gift ? { gift: true } : {}),
        ...(upgrade ? { upgrade: true } : {}),
      });
      if (!result.url) throw new Error('missing_checkout');
      navigateToCheckout(result.url);
    },
  });
  return (
    <div className={styles.panel}>
      <h2>{t('summary')}</h2>
      <p>{item.title}</p>
      <p className={styles.price}>{formatMoney(item.amount, item.currency, locale)}</p>
      {item.kind === 'subscription' ? (
        <p>{item.interval === 'month' ? t('perMonth') : t('perYear')}</p>
      ) : null}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
      >
        <label>
          {t('promoCode')}
          <input
            name="promoCode"
            value={promoCode}
            maxLength={64}
            autoComplete="off"
            onChange={(event) => setPromoCode(event.target.value)}
          />
        </label>
        {item.kind === 'subscription' && giftsEnabled && !item.upgrade ? (
          <>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={gift}
                onChange={(event) => {
                  setGift(event.target.checked);
                }}
              />
              {t('gift')}
            </label>
            {gift ? <p>{t('giftNotice')}</p> : null}
          </>
        ) : null}
        {item.upgrade && !gift ? (
          <>
            <p>{t('upgrade')}</p>
            <p>{t('upgradeNotice')}</p>
          </>
        ) : null}
        <PillButton type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? t('loading') : t('pay')}
        </PillButton>
        <p>{t('payNotice')}</p>
        {mutation.isError ? <p role="alert">{t('error')}</p> : null}
      </form>
    </div>
  );
}

export function FakeCheckout({ id, locale }: { id: number; locale: Locale }) {
  const t = useTranslations('payments');
  const mutation = useMutation({
    mutationFn: async (status: 'succeeded' | 'failed' | 'pending') => {
      await postPaymentAction('simulate', { paymentId: id, status });
      navigateToCheckout(
        `/${locale}/checkout/${status === 'succeeded' ? 'success' : status}?payment=${id}`,
      );
    },
  });
  const succeed = () => mutation.mutate('succeeded');
  const fail = () => mutation.mutate('failed');
  const wait = () => mutation.mutate('pending');
  return (
    <div className={styles.panel}>
      <p>{t('fakeIntro')}</p>
      <PillButton disabled={mutation.isPending} onClick={succeed}>
        {t('simulateSuccess')}
      </PillButton>
      <PillButton variant="outline" disabled={mutation.isPending} onClick={fail}>
        {t('simulateFailure')}
      </PillButton>
      <PillButton variant="outline" disabled={mutation.isPending} onClick={wait}>
        {t('simulatePending')}
      </PillButton>
      {mutation.isPending ? <p role="status">{t('loading')}</p> : null}
      {mutation.isError ? <p role="alert">{t('error')}</p> : null}
    </div>
  );
}
