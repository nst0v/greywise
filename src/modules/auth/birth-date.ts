import { portal } from '@/config/portal';
import { earliestBirthYear } from '@/modules/account/personal-data';

import type { Locale } from '@/i18n/config';

export function birthYears(today = new Date()) {
  const latest = today.getUTCFullYear() - portal.minAge;
  return Array.from({ length: latest - earliestBirthYear + 1 }, (_, index) => {
    const value = String(latest - index);
    return { value, label: value };
  });
}

export function birthMonths(locale: Locale) {
  const format = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  return Array.from({ length: 12 }, (_, index) => {
    const parts = format.formatToParts(Date.UTC(2000, index, 1));
    const value = String(index + 1).padStart(2, '0');
    return { value, label: parts.find((part) => part.type === 'month')?.value ?? value };
  });
}

export function birthDays(month: string, year: string) {
  // Allow leap day until the year is known. A changed month never silently changes the day.
  const last = month ? new Date(Date.UTC(Number(year || 2000), Number(month), 0)).getUTCDate() : 31;
  return Array.from({ length: 31 }, (_, index) => ({
    value: String(index + 1).padStart(2, '0'),
    label: String(index + 1),
    disabled: index >= last,
  }));
}
