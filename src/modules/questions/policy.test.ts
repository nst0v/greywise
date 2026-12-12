import { describe, it, expect } from 'vitest';

import { day, questionQuota, stateSchema, submitSchema, questionId } from './policy';

describe('fan questions', () => {
  it('releases each slot exactly 24 hours after submission, regardless of locale', () => {
    const now = Date.parse('2026-10-25T02:00:00Z');
    const slots = [
      new Date(now - day + 1).toISOString(),
      new Date(now - day + 3600000).toISOString(),
    ];
    expect(questionQuota(slots, now)).toEqual({
      remaining: 0,
      next: new Date(now + 1).toISOString(),
    });
    expect(questionQuota(slots, now + 1)).toEqual({
      remaining: 1,
      next: new Date(now + 3600000).toISOString(),
    });
    expect(questionQuota(slots, now + 3600000)).toEqual({ remaining: 2, next: null });
  });
  it('validates identities and protocol fields server side', () => {
    const input = {
      requestId: crypto.randomUUID(),
      language: 'uk',
      body: '  Куди зникли старі світлини? ',
    };
    expect(submitSchema.parse(input).body).toBe(input.body.trim());
    for (const bad of [
      { author: 4 },
      { status: 'visible' },
      { language: 'en' },
      { body: '   ' },
      { body: 'x'.repeat(601) },
      { requestId: 'i' },
    ])
      expect(submitSchema.safeParse({ ...input, ...bad }).success).toBe(false);
    expect(stateSchema.safeParse({ id: 1, active: true, user: 3 }).success).toBe(false);
    for (const bad of ['1.2', '1e3', '0', '-1', '9000000000', '01'])
      expect(questionId.safeParse(bad).success).toBe(false);
  });
});
