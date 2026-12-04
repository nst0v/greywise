import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { LocalDate } from '@/components/ui/local-date';

const value = '2026-12-05T00:30:00Z';
const serverTimezone = 'America/Los_Angeles';
afterEach(() => vi.unstubAllEnvs());

it.each(['ru', 'uk'] as const)(
  'starts %s date markup in UTC even on a different server timezone',
  (locale) => {
    vi.stubEnv('TZ', serverTimezone);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(serverTimezone);
    const options = { dateStyle: 'medium', timeStyle: 'short' } as const;
    const utc = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
      new Date(value),
    );
    const server = new Intl.DateTimeFormat(locale, options).format(new Date(value));
    expect(utc).not.toBe(server);
    const markup = renderToStaticMarkup(<LocalDate value={value} locale={locale} />);
    expect(markup).toContain(utc);
    expect(markup).not.toContain(server);
    expect(markup).toContain(value);
  },
);
