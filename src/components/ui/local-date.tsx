'use client';

import { useEffect, useState } from 'react';

import type { Locale } from '@/i18n/config';

export function LocalDate({
  value,
  locale,
  short = false,
}: {
  value: string;
  locale: Locale;
  short?: boolean;
}) {
  const [timezone, setTimezone] = useState('UTC');
  useEffect(() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const format: Intl.DateTimeFormatOptions = {
    ...(short
      ? { day: 'numeric' as const, month: 'long' as const }
      : { dateStyle: 'medium' as const, timeStyle: 'short' as const }),
    timeZone: timezone,
  };
  return (
    <time dateTime={value}>{new Intl.DateTimeFormat(locale, format).format(new Date(value))}</time>
  );
}
