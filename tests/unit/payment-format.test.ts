import { describe, expect, it } from 'vitest';

import { formatMoney } from '@/components/features/payments/format';

// Node and Chromium ship different Ukrainian currency-symbol data; ISO codes stay stable.
describe('hydration-stable payment prices', () => {
  it('formats minor units with an explicit ISO currency in each portal language', () => {
    for (const locale of ['ru', 'uk'] as const)
      for (const currency of ['RUB', 'UAH', 'EUR'] as const)
        expect(formatMoney(19900, currency, locale)).toBe(`199,00\u00a0${currency}`);
  });
});
