import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';

import { Select } from '@/components/ui/overlays';
import { birthDays, birthMonths, birthYears } from '@/modules/auth/birth-date';

import styles from './auth.module.css';

import type { Locale } from '@/i18n/config';

export function RegistrationBirthday({
  locale,
  error,
  onChange,
}: {
  locale: Locale;
  error?: string;
  onChange: (date: string) => void;
}) {
  const t = useTranslations('auth');
  const errorId = useId();
  const [{ day, month, year }, setDate] = useState({ day: '', month: '', year: '' });
  const years = useMemo(() => birthYears(), []);
  const months = useMemo(() => birthMonths(locale), [locale]);
  const days = useMemo(() => birthDays(month, year), [month, year]);
  const complete = Boolean(day && month && year);
  const fields = [
    { name: 'day', label: t('birthDay'), value: day, items: days },
    { name: 'month', label: t('birthMonth'), value: month, items: months },
    { name: 'year', label: t('birthYear'), value: year, items: years },
  ] as const;
  return (
    <fieldset className={styles.birthday}>
      <legend>
        {t('birthDate')}
        <span aria-hidden="true"> *</span>
      </legend>
      <div className={styles.dateParts}>
        {fields.map(({ name, label, value, items }) => (
          <Select
            key={name}
            name={name}
            label={label}
            labelAsPlaceholder
            autoComplete={`bday-${name}`}
            required
            invalid={Boolean(error) && (!value || complete)}
            describedBy={error ? errorId : undefined}
            items={items}
            value={value}
            onValueChange={(part) => {
              const next = { day, month, year, [name]: part };
              setDate(next);
              onChange(
                next.year && next.month && next.day
                  ? [next.year, next.month, next.day].join('-')
                  : '',
              );
            }}
          />
        ))}
      </div>
      <input type="hidden" name="birthDate" value={complete ? [year, month, day].join('-') : ''} />
      {error && (
        <span id={errorId} className="brand-field__hint" role="alert">
          <CircleAlert aria-hidden size={15} />
          {error}
        </span>
      )}
    </fieldset>
  );
}
