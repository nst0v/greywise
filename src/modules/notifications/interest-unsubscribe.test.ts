import { createHmac } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  secret: 'interest-unsubscribe-test-secret-not-real-0000',
  getPayload: vi.fn(),
  rate: vi.fn(async (): Promise<{ allowed: boolean; retryAfterSeconds?: number }> => ({
    allowed: true,
  })),
}));
vi.mock('@/lib/env', () => ({
  env: { PAYLOAD_SECRET: fixture.secret, NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' },
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: fixture.getPayload }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: fixture.rate }));

import { GET, POST } from '@/app/api/notifications/interest-unsubscribe/route';

import {
  interestUnsubscribeUrl,
  signInterestUnsubscribeToken,
  unsubscribeShopInterest,
  verifyInterestUnsubscribeToken,
} from './interest-unsubscribe';
import { signUnsubscribeToken } from './unsubscribe';

import type { Payload } from 'payload';

const now = new Date('2026-12-04T12:00:00Z');
const interest = { id: 41, key: 'contact-product-opt-in-key', locale: 'uk' as const };
const token = () => signInterestUnsubscribeToken(interest, now);
function payloadFixture(key: string | null = interest.key) {
  const find = vi.fn(async () => ({ docs: key ? [{ id: interest.id, key }] : [] }));
  const execute = vi.fn(async () => ({ rows: [] }));
  const payload = { find, db: { drizzle: { execute } } } as unknown as Payload;
  return { payload, find, execute };
}
const request = (signedToken = token(), body = 'List-Unsubscribe=One-Click') =>
  new Request(
    `http://localhost:3000/api/notifications/interest-unsubscribe?token=${encodeURIComponent(signedToken)}`,
    { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body },
  );

beforeEach(() => {
  vi.useFakeTimers({ now });
  fixture.rate.mockResolvedValue({ allowed: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('guest product-interest email unsubscribe', () => {
  it('signs the individual opt-in without exposing its key, recipient or contact', () => {
    const signed = token();
    const parsed = verifyInterestUnsubscribeToken(signed, now);
    expect(parsed).toMatchObject({ scope: 'shop-interest', id: 41, locale: 'uk' });
    expect(Buffer.from(signed.split('.')[0] ?? '', 'base64url').toString('utf8')).not.toContain(
      interest.key,
    );
    expect(verifyInterestUnsubscribeToken(signed + 'x', now)).toBeNull();
    expect(verifyInterestUnsubscribeToken(signed, new Date('2027-12-04'))).toBeNull();
    expect(verifyInterestUnsubscribeToken(signed, now, fixture.secret + 'changed')).toBeNull();
    expect(verifyInterestUnsubscribeToken(signed + '.extra', now)).toBeNull();
    expect(verifyInterestUnsubscribeToken('invalid', now)).toBeNull();
    expect(
      verifyInterestUnsubscribeToken(signUnsubscribeToken(41, 'merchReminder', 'uk', now), now),
    ).toBeNull();
    const encoded = Buffer.from(JSON.stringify({ ...parsed, scope: 'another-scope' })).toString(
      'base64url',
    );
    expect(
      verifyInterestUnsubscribeToken(
        `${encoded}.${createHmac('sha256', fixture.secret).update(encoded).digest('base64url')}`,
        now,
      ),
    ).toBeNull();
  });

  it.each(['ru', 'uk'] as const)(
    'GET shows a %s confirmation without reading or mutating the database',
    async (locale) => {
      const url = interestUnsubscribeUrl({ ...interest, locale });
      const response = await GET(new Request(url));
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(`lang="${locale}"`);
      expect(html).toContain('method="post"');
      expect(response.headers.get('referrer-policy')).toBe('no-referrer');
      expect(fixture.getPayload).not.toHaveBeenCalled();
      expect(fixture.rate).not.toHaveBeenCalled();
      if (locale === 'uk') expect(html).not.toMatch(/[ыэъё]/iu);
    },
  );

  it('accepts RFC8058 one-click POST and replay while affecting only a matching guest opt-in', async () => {
    const db = payloadFixture();
    fixture.getPayload.mockResolvedValue(db.payload);
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Ці листи більше не надходитимуть.');
    expect(db.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'shopInterests',
        where: { id: { equals: 41 }, user: { exists: false } },
      }),
    );
    expect(db.execute).toHaveBeenCalledOnce();
    db.find.mockResolvedValue({ docs: [] });
    expect((await POST(request())).status).toBe(200);
    expect(db.execute).toHaveBeenCalledOnce();
  });

  it('leaves a replaced record subscribed when its key no longer matches the signed token', async () => {
    const db = payloadFixture('different-product-contact-key');
    expect(await unsubscribeShopInterest(db.payload, token())).toBeNull();
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('rejects invalid capabilities before touching the database or rate limiter', async () => {
    expect(
      (
        await GET(
          new Request('http://localhost:3000/api/notifications/interest-unsubscribe?token=invalid'),
        )
      ).status,
    ).toBe(400);
    expect((await POST(request('invalid'))).status).toBe(400);
    expect(fixture.getPayload).not.toHaveBeenCalled();
    expect(fixture.rate).not.toHaveBeenCalled();
  });

  it('bounds POST input and respects the existing write limiter', async () => {
    expect((await POST(request(token(), 'x'.repeat(1025)))).status).toBe(413);
    expect(fixture.getPayload).not.toHaveBeenCalled();
    fixture.rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 45 });
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(fixture.getPayload).not.toHaveBeenCalled();
  });
});
