import { describe, expect, it } from 'vitest';

import { signUnsubscribeToken, unsubscribePage, verifyUnsubscribeToken } from './unsubscribe';

const now = new Date('2026-12-04T12:00:00Z');
const secret = 'test-secret-with-more-than-thirty-two-characters';
describe('per-type email unsubscribe', () => {
  it('binds a signed link to one recipient, one type and its email locale', () => {
    const token = signUnsubscribeToken(12, 'reply', 'uk', now, secret);
    expect(verifyUnsubscribeToken(token, now, secret)).toMatchObject({
      userId: 12,
      type: 'reply',
      locale: 'uk',
    });
    expect(verifyUnsubscribeToken(`${token}a`, now, secret)).toBeNull();
    expect(verifyUnsubscribeToken(token, now, `${secret}changed`)).toBeNull();
    expect(verifyUnsubscribeToken(token, new Date('2027-12-04'), secret)).toBeNull();
    expect(verifyUnsubscribeToken(`${token}.extra`, now, secret)).toBeNull();
    expect(verifyUnsubscribeToken('invalid', now, secret)).toBeNull();
  });
  it.each(['ru', 'uk'] as const)(
    'renders %s confirmation without changing preferences on GET',
    (locale) => {
      const html = unsubscribePage(
        locale,
        'confirm',
        '/api/notifications/unsubscribe?token=a&test=b',
      );
      expect(html).toContain(`lang="${locale}"`);
      expect(html).toContain('method="post"');
      expect(html).toContain('&amp;test=');
      if (locale === 'uk') expect(html).not.toMatch(/[ыэъё]/iu);
    },
  );
});
