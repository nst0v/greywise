'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { z } from 'zod';

import { Input, Select } from '@/components/ui/overlays';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';

import { navigateToCheckout } from '../payments/api';
import { formatMoney } from '../payments/format';

import { postShopAction, ShopRequestError } from './api';
import { shopError } from './labels';
import styles from './shop.module.css';

import type { Locale } from '@/i18n/config';
import type { ShopCart } from '@/modules/shop/view-types';

const quoteSchema = z.object({
  subtotal: z.number(),
  discount: z.number(),
  shippingCost: z.number(),
  total: z.number(),
});

export function ShopCheckout({ cart, locale }: { cart: ShopCart; locale: Locale }) {
  const t = useTranslations('shop');
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID());
  const [shippingMethod, setShippingMethod] = useState('pickup');
  const [country, setCountry] = useState('RU');
  const [promoCode, setPromoCode] = useState('');
  const [quote, setQuote] = useState<z.infer<typeof quoteSchema> | null>(null);
  const [quotedPromo, setQuotedPromo] = useState('');
  const shippingItems = [
    { value: 'pickup', label: t('pickup') },
    { value: 'cdek', label: t('cdek'), disabled: true },
    { value: 'russianPost', label: t('russianPost'), disabled: true },
    { value: 'novaPoshta', label: t('novaPoshta'), disabled: true },
  ];
  const postalPatterns: Record<string, string> = {
    RU: '\d{6}',
    UA: '\d{5}',
    DE: '\d{5}',
    PL: '\d{2}-\d{3}',
  };
  const hasPriceChanges = cart.items.some((item) => item.priceChanged);
  const quoteMutation = useMutation({
    mutationFn: async (code: string) => {
      const response = await fetch('/api/shop/quote', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currency: cart.currency, locale, promoCode: code }),
        signal: AbortSignal.timeout(15000),
      });
      const raw: unknown = await response.json();
      if (!response.ok) throw new ShopRequestError('promo');
      return quoteSchema.parse(raw);
    },
    onSuccess: (next, code) => {
      setQuote(next);
      setQuotedPromo(code);
    },
    onError: () => setQuote(null),
  });
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const result = await postShopAction('checkout', {
        currency: cart.currency,
        locale,
        idempotencyKey: key,
        shippingMethod,
        contact: {
          name: String(form.get('name') ?? ''),
          email: String(form.get('email') ?? ''),
          ...(form.get('phone') ? { phone: String(form.get('phone')) } : {}),
        },
        ...(shippingMethod === 'pickup'
          ? {}
          : {
              address: {
                country,
                city: String(form.get('city') ?? ''),
                street: String(form.get('street') ?? ''),
                postalCode: String(form.get('postalCode') ?? ''),
              },
            }),
        ...(promoCode.trim() ? { promoCode: promoCode.trim() } : {}),
        consent: form.get('consent') === 'on',
        acceptPriceChanges: form.get('acceptPriceChanges') === 'on',
      });
      if (!result.url) throw new ShopRequestError('unavailable');
      navigateToCheckout(result.url);
    },
    onError: (error) => {
      if (error instanceof ShopRequestError && error.code === 'priceChanged') {
        setQuote(null);
        router.refresh();
      }
    },
  });
  const currentQuote =
    quote && quotedPromo === promoCode.trim() && quote.subtotal === cart.subtotal ? quote : null;
  const money = (amount: number) => formatMoney(amount, cart.currency, locale);
  return (
    <form
      className={styles.checkoutGrid}
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate(new FormData(event.currentTarget));
      }}
    >
      <div className={styles.form}>
        <section className={styles.panel}>
          <h2>{t('contact')}</h2>
          <Input
            name="name"
            label={t('name')}
            autoComplete="name"
            minLength={2}
            maxLength={120}
            required
          />
          <Input
            name="email"
            label={t('email')}
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
          <Input name="phone" label={t('phone')} type="tel" autoComplete="tel" maxLength={24} />
        </section>
        <section className={styles.panel}>
          <h2>{t('delivery')}</h2>
          <Select
            label={t('delivery')}
            value={shippingMethod}
            onValueChange={setShippingMethod}
            items={shippingItems}
          />
          <p>{t('deliveryNotice')}</p>
          {shippingMethod !== 'pickup' ? (
            <>
              <Select
                label={t('country')}
                value={country}
                onValueChange={setCountry}
                items={[
                  { value: 'RU', label: t('countryRU') },
                  { value: 'UA', label: t('countryUA') },
                  { value: 'DE', label: t('countryDE') },
                  { value: 'PL', label: t('countryPL') },
                  { value: 'OTHER', label: t('countryOTHER') },
                ]}
              />
              <Input
                name="city"
                label={t('city')}
                autoComplete="address-level2"
                minLength={2}
                maxLength={100}
                required
              />
              <Input
                name="street"
                label={t('street')}
                autoComplete="street-address"
                minLength={3}
                maxLength={200}
                required
              />
              <Input
                name="postalCode"
                label={t('postalCode')}
                autoComplete="postal-code"
                minLength={2}
                maxLength={12}
                pattern={postalPatterns[country]}
                required
              />
            </>
          ) : null}
        </section>
        <section className={styles.panel}>
          <label className={styles.promo}>
            {t('promoCode')}
            <input
              name="promoCode"
              autoComplete="off"
              maxLength={64}
              value={promoCode}
              onChange={(event) => {
                setPromoCode(event.target.value);
                quoteMutation.reset();
              }}
            />
          </label>
          <PillButton
            variant="outline"
            disabled={!promoCode.trim() || quoteMutation.isPending}
            onClick={() => quoteMutation.mutate(promoCode.trim())}
          >
            {quoteMutation.isPending ? t('loading') : t('applyPromo')}
          </PillButton>
          {quoteMutation.isError ? <p role="alert">{t('promoError')}</p> : null}
        </section>
      </div>
      <aside className={styles.summary}>
        <h2>{t('summary')}</h2>
        <ul className={styles.orderItems}>
          {cart.items.map((item) => (
            <li key={item.sku}>
              <span>
                {item.title}
                <small>{t('units', { count: item.qty })}</small>
              </span>
              <span>{money(item.unitPrice * item.qty)}</span>
              {item.priceChanged ? (
                <p className={styles.notice}>
                  {t('priceChanged', {
                    previous: money(item.previousUnitPrice ?? item.unitPrice),
                    current: money(item.unitPrice),
                  })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>{t('subtotal')}</dt>
            <dd>{money(cart.subtotal)}</dd>
          </div>
          {currentQuote ? (
            <div>
              <dt>{t('discount')}</dt>
              <dd>{money(currentQuote.discount)}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('shipping')}</dt>
            <dd>{money(currentQuote?.shippingCost ?? 0)}</dd>
          </div>
          <div className={styles.total}>
            <dt>{t('total')}</dt>
            <dd>{money(currentQuote?.total ?? cart.subtotal)}</dd>
          </div>
        </dl>
        {hasPriceChanges ? (
          <label className={styles.check}>
            <input name="acceptPriceChanges" type="checkbox" required />
            <span>{t('acceptPriceChanges')}</span>
          </label>
        ) : null}
        <label className={styles.check}>
          <input name="consent" type="checkbox" required />
          <span>
            {t('consent')} <NextLink href={`/${locale}/legal/terms`}>{t('consentLink')}</NextLink>
          </span>
        </label>
        <p>{t('reservationNotice')}</p>
        <p className={styles.notice}>{t('testMode')}</p>
        <PillButton type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? t('loading') : t('pay')}
        </PillButton>
        {mutation.isError ? <p role="alert">{shopError(t, mutation.error)}</p> : null}
      </aside>
    </form>
  );
}
