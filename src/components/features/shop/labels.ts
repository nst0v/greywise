import type { NamespacedTranslator } from '@/i18n/messages';

export function shopError(t: NamespacedTranslator<'shop'>, error: unknown) {
  const code = error instanceof Error ? error.message : '';
  const errors: Record<string, string> = {
    stock: t('stockError'),
    soldOut: t('stockError'),
    limit: t('stockError'),
    currency: t('currencyError'),
    currencyLocked: t('currencyError'),
    quantity: t('stockError'),
    currencyLock: t('currencyError'),
    drop: t('dropError'),
    early: t('dropError'),
    priceChanged: t('priceError'),
    promo: t('promoError'),
    forbidden: t('forbiddenError'),
    credentials: t('forbiddenError'),
    expired: t('reservationExpired'),
  };
  return errors[code] ?? t('error');
}
