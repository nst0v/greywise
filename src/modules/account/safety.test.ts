import { describe, expect, it, vi } from 'vitest';

import {
  assertCommunityRules,
  currentRules,
  rulesAcceptanceSchema,
  safetyPreferenceSchema,
} from './safety';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

vi.mock('@/modules/forum/transaction', () => ({ forumTransaction: vi.fn() }));
vi.mock('@/modules/auth/guards', () => ({ requireUser: vi.fn() }));

describe('community rules acceptance', () => {
  const req = { user: { locale: 'uk' } } as PayloadRequest;
  it('uses the CMS version, permits a matching receipt and requires renewed acceptance', async () => {
    const payload = {
      find: vi.fn().mockResolvedValue({ docs: [{ documentVersion: 'v2' }] }),
    } as unknown as Payload;
    await expect(currentRules(payload, req)).resolves.toBe('v2');
    await expect(
      assertCommunityRules(payload, req, {
        roles: ['fan'],
        consentRulesAt: '2026-12-04T00:00:00Z',
        consentRulesVersion: 'v2',
      } as User),
    ).resolves.toBeUndefined();
    await expect(
      assertCommunityRules(payload, req, {
        roles: ['fan'],
        consentRulesAt: '2026-12-04T00:00:00Z',
        consentRulesVersion: 'v1',
      } as User),
    ).rejects.toMatchObject({ code: 'rulesRequired', status: 409 });
    await expect(
      assertCommunityRules(payload, req, { roles: ['fan'], consentRulesVersion: 'v2' } as User),
    ).rejects.toMatchObject({ code: 'rulesRequired' });
  });
  it('fails closed if the current legal document is unavailable', async () => {
    const payload = { find: vi.fn().mockResolvedValue({ docs: [] }) } as unknown as Payload;
    await expect(currentRules(payload, req)).rejects.toMatchObject({ code: 'unavailable' });
  });
  it('requires explicit acceptance and rejects unbounded or forged preferences', () => {
    expect(
      rulesAcceptanceSchema.safeParse({ locale: 'ru', version: 'v2', accepted: false }).success,
    ).toBe(false);
    expect(safetyPreferenceSchema.safeParse({ id: -1, active: true, locale: 'uk' }).success).toBe(
      false,
    );
    expect(
      safetyPreferenceSchema.safeParse({ id: 3, active: true, locale: 'uk', user: 8 }).success,
    ).toBe(false);
  });
});
