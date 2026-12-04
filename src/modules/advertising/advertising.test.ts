import { describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';

import { adLeadSchema } from './schema';
import { submitAdLead } from './service';
import { leadFormToken, validLeadToken } from './spam';

const mocks = vi.hoisted(() => ({
  create: vi.fn(async () => ({ id: 1 })),
  rate: vi.fn(async () => ({ allowed: true })),
  policy: vi.fn(async () => ({ features: { adsPage: true }, maintenanceMode: false })),
  eval: vi.fn(async () => 1),
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => ({ create: mocks.create }) }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/lib/redis', () => ({ getReadyRedis: async () => ({ eval: mocks.eval }) }));
vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: mocks.policy }));

const valid = {
  company: 'Fixture studio',
  contactName: 'Fixture contact',
  email: 'FIXTURE@example.invalid',
  message: 'A project proposal for a music video.',
  locale: 'uk',
  website: '',
  token: leadFormToken(Date.now() - 3000),
};
const request = (body: unknown, origin = env.NEXT_PUBLIC_SITE_URL) =>
  new Request(new URL('/api/advertising', env.NEXT_PUBLIC_SITE_URL), {
    method: 'POST',
    headers: { origin: new URL(origin).origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
describe('advertiser intake', () => {
  it('validates contact fields, length and the honeypot', () => {
    expect(adLeadSchema.parse(valid).email).toBe('fixture@example.invalid');
    for (const patch of [
      { website: 'bot' },
      { email: 'invalid' },
      { message: 'short' },
      { company: '' },
      { locale: 'en' },
    ])
      expect(adLeadSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
  it('requires a signed fresh form with time to fill it in', () => {
    const now = 1800000000000;
    expect(validLeadToken(leadFormToken(now - 3000), now)).toBe(true);
    expect(validLeadToken(leadFormToken(now), now)).toBe(false);
    expect(validLeadToken(leadFormToken(now - 7200001), now)).toBe(false);
    expect(validLeadToken(leadFormToken(now - 3000) + 'a', now)).toBe(false);
    expect(validLeadToken('invalid', now)).toBe(false);
  });
  it('stores the validated private lead and only the server chooses its pipeline status', async () => {
    const response = await submitAdLead(request({ ...valid, status: 'closed' }));
    expect(response.status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'adRequests',
        data: expect.objectContaining({
          status: 'new',
          locale: 'uk',
          email: 'fixture@example.invalid',
        }),
      }),
    );
  });
  it('rejects cross-origin submissions and spam before persistence', async () => {
    const before = mocks.create.mock.calls.length;
    expect((await submitAdLead(request(valid, 'https://other.invalid'))).status).toBe(403);
    expect((await submitAdLead(request({ ...valid, website: 'filled' }))).status).toBe(400);
    mocks.eval.mockResolvedValueOnce(4);
    expect((await submitAdLead(request(valid))).status).toBe(429);
    expect(mocks.create.mock.calls.length).toBe(before);
  });
  it('honors feature and maintenance switches', async () => {
    mocks.policy.mockResolvedValueOnce({ features: { adsPage: false }, maintenanceMode: false });
    expect((await submitAdLead(request(valid))).status).toBe(404);
    mocks.policy.mockResolvedValueOnce({ features: { adsPage: true }, maintenanceMode: true });
    expect((await submitAdLead(request(valid))).status).toBe(404);
  });
});
