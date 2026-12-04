'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PlanCard } from '@/components/brand';
import { currencies, type Currency, type Locale } from '@/i18n/config';

import { formatMoney } from './format';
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
              return alternate ? [formatMoney(alternate.amount, code, locale)] : [];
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
                headingLevel={2}
                title={plan.name}
                features={perks.map((label) => ({ label, included: true }))}
                variant={
                  plan.code === 'star' ? 'olive' : plan.code === 'legend' ? 'peach' : 'paper'
                }
                price={
                  price
                    ? `${formatMoney(price.amount, currency, locale)} ${interval === 'month' ? t('perMonth') : t('perYear')}`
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
              <p className={styles.inheritance}>{plan.level > 1 ? t('includesLower') : null}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}
