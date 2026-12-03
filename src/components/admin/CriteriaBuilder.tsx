'use client';

import { useField, useTranslation } from '@payloadcms/ui';

import { defaultLocale, isLocale } from '@/i18n/config';
import { badgeEventTypes, criteriaSchema } from '@/modules/badges/schemas';

import { badgeAdminCopy, badgeEventLabel } from './badge-admin-labels';
import styles from './badge-admin.module.css';

import type { Locale } from '@/i18n/config';
import type { Criterion } from '@/modules/badges/schemas';
import type { JSONFieldClientProps } from 'payload';

const types = ['counter', 'streak', 'firstN', 'manual', 'composite'] as const;
function fresh(type: string): Criterion {
  switch (type) {
    case 'counter':
      return { type, event: 'PostCreated', threshold: 1 };
    case 'streak':
      return { type, event: 'DailyVisit', days: 3 };
    case 'firstN':
      return { type, source: 'registration', count: 100 };
    case 'composite':
      return { type, allOf: [{ type: 'counter', event: 'PostCreated', threshold: 1 }] };
    default:
      return { type: 'manual' };
  }
}
function CriteriaFields({
  value,
  change,
  locale,
  depth = 1,
}: {
  value: Criterion;
  change: (value: Criterion) => void;
  locale: Locale;
  depth?: number;
}) {
  const t = badgeAdminCopy[locale];
  return (
    <div className={styles.criteria}>
      <label>
        {t.type}
        <select value={value.type} onChange={(event) => change(fresh(event.target.value))}>
          {types
            .filter((type) => type !== 'composite' || depth < 4)
            .map((type) => (
              <option key={type} value={type}>
                {t[type]}
              </option>
            ))}
        </select>
      </label>
      {(value.type === 'counter' || value.type === 'streak') && (
        <label>
          {t.event}
          <select
            value={value.event}
            onChange={(event) => {
              const parsed = badgeEventTypes.find((type) => type === event.target.value);
              if (parsed) change({ ...value, event: parsed });
            }}
          >
            {badgeEventTypes.map((event) => (
              <option key={event} value={event}>
                {badgeEventLabel(event, locale)}
              </option>
            ))}
          </select>
        </label>
      )}
      {value.type === 'counter' && (
        <>
          <label>
            {t.threshold}
            <input
              type="number"
              min={1}
              max={1000000}
              value={value.threshold}
              onChange={(event) => change({ ...value, threshold: event.target.valueAsNumber })}
            />
          </label>
          <label>
            {t.window}
            <input
              type="number"
              min={1}
              max={3660}
              placeholder={t.noWindow}
              value={value.windowDays ?? ''}
              onChange={(event) =>
                change({
                  type: value.type,
                  event: value.event,
                  threshold: value.threshold,
                  ...(event.target.value ? { windowDays: event.target.valueAsNumber } : {}),
                })
              }
            />
          </label>
        </>
      )}
      {value.type === 'streak' && (
        <label>
          {t.days}
          <input
            type="number"
            min={1}
            max={3660}
            value={value.days}
            onChange={(event) => change({ ...value, days: event.target.valueAsNumber })}
          />
        </label>
      )}
      {value.type === 'firstN' && (
        <>
          <label>
            {t.source}
            <select
              value={value.source}
              onChange={(event) =>
                change({
                  ...value,
                  source: event.target.value === 'purchase' ? 'purchase' : 'registration',
                })
              }
            >
              <option value="registration">{t.registration}</option>
              <option value="purchase">{t.purchase}</option>
            </select>
          </label>
          <label>
            {t.count}
            <input
              type="number"
              min={1}
              max={1000000}
              value={value.count}
              onChange={(event) => change({ ...value, count: event.target.valueAsNumber })}
            />
          </label>
        </>
      )}
      {value.type === 'manual' && <p>{t.manualHelp}</p>}
      {value.type === 'composite' && (
        <>
          {value.allOf.map((criterion, index) => (
            <fieldset key={index}>
              <legend>{index + 1}</legend>
              <CriteriaFields
                value={criterion}
                locale={locale}
                depth={depth + 1}
                change={(child) =>
                  change({
                    ...value,
                    allOf: value.allOf.map((prior, position) =>
                      position === index ? child : prior,
                    ),
                  })
                }
              />
              <button
                className="greywiese-admin-button"
                type="button"
                disabled={value.allOf.length <= 1}
                onClick={() =>
                  change({
                    ...value,
                    allOf: value.allOf.filter((_, position) => position !== index),
                  })
                }
              >
                {t.remove}
              </button>
            </fieldset>
          ))}
          <button
            className="greywiese-admin-button"
            type="button"
            disabled={value.allOf.length >= 8}
            onClick={() => change({ ...value, allOf: [...value.allOf, fresh('counter')] })}
          >
            {t.add}
          </button>
        </>
      )}
    </div>
  );
}

export function CriteriaBuilder({ path, readOnly }: JSONFieldClientProps) {
  const { value, setValue, showError, errorMessage } = useField<Criterion>({ path });
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const parsed = criteriaSchema.safeParse(value);
  return (
    <fieldset
      className={styles.criteriaPanel}
      disabled={readOnly}
      data-testid="badge-criteria-builder"
    >
      <legend>{badgeAdminCopy[locale].criteria}</legend>
      <CriteriaFields
        value={parsed.success ? parsed.data : { type: 'manual' }}
        change={setValue}
        locale={locale}
      />
      {showError && <p role="alert">{errorMessage || badgeAdminCopy[locale].invalid}</p>}
    </fieldset>
  );
}
