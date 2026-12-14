import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SafetyCenter } from '@/components/features/safety/center';

import ru from '../../messages/ru/safety.json';
import uk from '../../messages/uk/safety.json';

import type { Locale } from '@/i18n/config';
import type { safetyMine } from '@/modules/safety/read';

const empty = { page: 1, hasNextPage: false, reports: [], appeals: [], actions: [] };

function render(
  locale: Locale,
  history?: Awaited<ReturnType<typeof safetyMine>>,
  blockedUsers: number[] = [],
) {
  const client = new QueryClient();
  if (history) {
    client.setQueryData(['safety', 'mine', 1], history);
    client.setQueryData(['safety', 'state'], {
      id: 101,
      rulesAccepted: true,
      blockedUsers,
      mutedThreads: [],
    });
  }
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={{ safety: locale === 'ru' ? ru : uk }}
      timeZone="UTC"
    >
      <QueryClientProvider client={client}>
        <SafetyCenter locale={locale} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe('account safety panel', () => {
  it('keeps the form available while loading and leaves the main heading to the account', () => {
    const html = render('ru');
    expect(html).toContain(ru.loading);
    expect(html).toContain(ru.reportUrl);
    expect(html).toContain('type="url" required=""');
    expect(html).not.toContain('<main');
    expect(html).not.toContain('<h1');
    expect(html).not.toContain(ru.empty);
  });

  it.each([
    ['ru', ru],
    ['uk', uk],
  ] as const)('shows meaningful empty states in %s', (locale, copy) => {
    const html = render(locale, empty);
    expect(html).toContain(copy.empty);
    expect(html).toContain(copy.noneBlocked);
    expect(html).toContain(copy.noneMuted);
    expect(html).not.toContain(copy.more);
    expect(html).not.toContain('<nav');
  });

  it('distinguishes overlapping report and appeal IDs and limits long preference lists', () => {
    const createdAt = '2026-01-01T10:00:00.000Z';
    const html = render(
      'uk',
      {
        ...empty,
        hasNextPage: true,
        reports: [{ id: 3, status: 'pending', reason: 'spam', resolution: null, createdAt }],
        appeals: [{ id: 3, action: 2, status: 'approved', resolution: '<script>', createdAt }],
        actions: [{ id: 2, action: 'warn', reason: 'Пояснення', createdAt }],
      },
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
    expect(html).toContain('Скарга №3');
    expect(html).toContain('Звернення №3');
    expect(html).toContain(uk.statuses.pending);
    expect(html).toContain(uk.statuses.approved);
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain(uk.appeal);
    expect(html).toContain(uk.next);
    expect(html).toContain('Учасник №10');
    expect(html).not.toContain('Учасник №11');
    expect(html).toContain(uk.more);
  });
});
