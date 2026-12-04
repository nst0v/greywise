'use client';

import { useEffect, useState } from 'react';

import type { Locale } from '@/i18n/config';

export function LocalDate({ value, locale }: { value: string; locale: Locale }) {
  const [timezone, setTimezone] = useState('UTC');
  useEffect(() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const format: Intl.DateTimeFormatOptions = {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  };
  return (
    <time dateTime={value}>{new Intl.DateTimeFormat(locale, format).format(new Date(value))}</time>
  );
}
