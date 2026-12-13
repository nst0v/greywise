'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';

import { formatMoney } from '../payments/format';

import { postShopAction } from './api';
import { shopError } from './labels';
import styles from './shop.module.css';

import type { Locale } from '@/i18n/config';
import type { ShopCart } from '@/modules/shop/view-types';

export function Cart({ initialCart, locale }: { initialCart: ShopCart; locale: Locale }) {
  const t = useTranslations('shop');
  const query = useQuery({
    queryKey: ['shop-cart', locale, initialCart.currency],
    initialData: { cart: initialCart },
    queryFn: async () => {
      const response = await fetch(
        `/api/shop/cart?locale=${locale}&currency=${initialCart.currency}`,
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) throw new Error('unavailable');
      return (await response.json()) as { cart: ShopCart };
    },
    staleTime: 15000,
    refetchInterval: 20000,
  });
  const cart = query.data.cart;
  const mutation = useMutation({
    mutationFn: ({ item, qty }: { item: ShopCart['items'][number]; qty: number }) =>
      postShopAction('cart', {
        productId: item.productId,
        sku: item.sku,
        qty,
        currency: cart.currency,
        locale,
        operation: 'set',
      }),
    onSuccess: () => query.refetch(),
  });
  if (!cart.items.length)
    return (
      <div className={styles.empty}>
        <h2>{t('emptyCart')}</h2>
        <p>{t('emptyCartBody')}</p>
        <PillButton href={`/${locale}/shop`}>{t('catalog')}</PillButton>
      </div>
    );
  return (
    <div className={styles.checkoutGrid}>
      <div>
        <p className={styles.notice}>{t('currencyLock', { currency: cart.currency })}</p>
        <ul className={styles.cartItems}>
          {cart.items.map((item) => (
            <li key={item.sku}>
              <div className={styles.lineHeading}>
                <h2>
                  <NextLink
                    href={`/${locale}/shop/p/${encodeURIComponent(item.slug)}?currency=${cart.currency}`}
                  >
                    {item.title}
                  </NextLink>
                </h2>
                <span>{formatMoney(item.qty * item.unitPrice, cart.currency, locale)}</span>
              </div>
              <p className={styles.muted}>{item.sku}</p>
              <label className={styles.quantity}>
                {t('quantity')}
                <input
                  key={`${item.sku}:${item.qty}`}
                  aria-label={`${t('quantity')} · ${item.title}`}
                  type="number"
                  min="1"
                  max={Math.max(item.qty, Math.min(item.available, item.maxPerOrder))}
                  defaultValue={item.qty}
                  inputMode="numeric"
                  disabled={mutation.isPending}
                  onBlur={(event) => {
                    const qty = Number(event.target.value);
                    if (Number.isInteger(qty) && qty > 0 && qty !== item.qty)
                      mutation.mutate({ item, qty });
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur();
                  }}
                />
              </label>
              <PillButton
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ item, qty: 0 })}
              >
                {t('remove')}
              </PillButton>
              {item.priceChanged ? (
                <p className={styles.notice}>
                  {t('priceChanged', {
                    previous: formatMoney(
                      item.previousUnitPrice ?? item.unitPrice,
                      cart.currency,
                      locale,
                    ),
                    current: formatMoney(item.unitPrice, cart.currency, locale),
                  })}
                </p>
              ) : null}
              {item.qty > item.available ? (
                <p role="status">{t('outOfStockInCart', { count: item.available })}</p>
              ) : null}
            </li>
          ))}
        </ul>
        {mutation.isError ? <p role="alert">{shopError(t, mutation.error)}</p> : null}
        {query.isError ? <p role="status">{t('stockStale')}</p> : null}
      </div>
      <aside className={styles.summary}>
        <h2>{t('summary')}</h2>
        <dl>
          <div>
            <dt>{t('subtotal')}</dt>
            <dd>{formatMoney(cart.subtotal, cart.currency, locale)}</dd>
          </div>
        </dl>
        <PillButton
          href={`/${locale}/shop/checkout`}
          disabled={cart.items.some((item) => item.qty > item.available)}
        >
          {t('checkout')}
        </PillButton>
        <PillButton href={`/${locale}/shop`} variant="outline">
          {t('continueShopping')}
        </PillButton>
      </aside>
    </div>
  );
}
