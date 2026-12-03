'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PlanCard } from '@/components/brand';
import { currencies, type Currency, type Locale } from '@/i18n/config';

import styles from './payments.module.css';

import type { PlanView } from '@/modules/payments/queries';

export function Pricing({
  plans,
  locale,
  initialCurrency,
}: {
  plans: PlanView[];
  locale: Locale;
  initialCurrency: Currency;
}) {
  const t = useTranslations('payments');
  const [currency, setCurrency] = useState(initialCurrency);
  const [interval, setInterval] = useState<'month' | 'year'>('month');
  const money = (amount: number, code: Currency) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount / 100);
  return (
    <>
      <div className={styles.controls}>
        <label>
          {t('currency')}
          <select
            value={currency}
            onChange={(event) => {
              const next = currencies.find((code) => code === event.target.value);
              if (next) setCurrency(next);
            }}
          >
            {currencies.map((code) => (
              <option value={code} key={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <div className="content-actions">
          <button
            type="button"
            className="pill-button pill-button--outline"
            aria-pressed={interval === 'month'}
            onClick={() => setInterval('month')}
          >
            {t('month')}
          </button>
          <button
            type="button"
            className="pill-button pill-button--outline"
            aria-pressed={interval === 'year'}
            onClick={() => setInterval('year')}
          >
            {t('year')}
          </button>
        </div>
      </div>
      <p>{t('yearSaving')}</p>
      {!plans.length ? <p>{t('noPlans')}</p> : null}
      <div className={styles.plans}>
        {plans.map((plan) => {
          const price = plan.prices.find(
            (row) => row.currency === currency && row.interval === interval,
          );
          const alternativePrices = currencies
            .filter((code) => code !== currency)
            .flatMap((code) => {
              const alternate = plan.prices.find(
                (row) => row.currency === code && row.interval === interval,
              );
              return alternate ? [money(alternate.amount, code)] : [];
            });
          const perks = [
            ...new Set(
              plans
                .filter((lower) => lower.level <= plan.level)
                .flatMap((lower) =>
                  (lower.perks ?? []).flatMap((perk) => (perk.text ? [perk.text] : [])),
                ),
            ),
          ];
          return (
            <div key={plan.id}>
              {plan.code === 'star' ? <p className={styles.highlight}>{t('bestValue')}</p> : null}
              <PlanCard
                title={plan.name}
                features={perks.map((label) => ({ label, included: true }))}
                imageLabel={plan.name}
                variant={
                  plan.code === 'star' ? 'olive' : plan.code === 'legend' ? 'peach' : 'paper'
                }
                price={
                  price
                    ? `${money(price.amount, currency)} ${interval === 'month' ? t('perMonth') : t('perYear')}`
                    : t('priceUnavailable')
                }
                alternativePrice={alternativePrices.join(' · ')}
                actionLabel={t('choose')}
                href={
                  price
                    ? `/${locale}/checkout?kind=subscription&productId=${plan.id}&interval=${interval}&currency=${currency}`
                    : undefined
                }
              />
              {plan.level > 1 ? <p>{t('includesLower')}</p> : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
