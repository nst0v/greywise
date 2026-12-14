import { describe, expect, it } from 'vitest';

import { authSchemas } from '@/modules/auth/schema';

import { hasReachedAge, instagramSchema } from './personal-data';

describe('profile details at signup', () => {
  const signup = {
    email: 'fan@example.invalid',
    nickname: '  Вітер_22  ',
    password: 'a'.repeat(14),
    passwordConfirm: 'a'.repeat(14),
    birthDate: '2000-02-29',
    consentPd: true,
    consentRules: true,
    consentPdVersion: 'notice-1',
    consentRulesVersion: 'rules-1',
  };
  it('normalizes a handle and allows both optional fields to be omitted', () => {
    expect(authSchemas.register.parse(signup)).toMatchObject({
      nickname: 'вітер_22',
      gender: 'unspecified',
      instagram: '',
    });
    expect(instagramSchema.parse(' @RaIn.12 ')).toBe('rain.12');
  });
  it.each([
    { passwordConfirm: 'b'.repeat(14) },
    { consentPd: false },
    { consentRules: false },
    { consentPdVersion: '' },
    { nickname: 'Admin' },
    { nickname: '...' + ' ' + '...' },
    { gender: 'other' },
    { birthDate: '2001-02-29' },
    { birthDate: '1899-11-11' },
    { birthDate: '2099-12-31' },
    { birthDate: new Date().toISOString().slice(0, 10) },
    { instagram: 'https://instagram.com/demo' },
    { instagram: '@' },
    { instagram: '...' },
    { instagram: 'bad..handle' },
    { instagram: 'bad.' },
    { role: 'admin' },
    { adultConfirmed: true },
  ])('rejects invalid registration details at both steps %#', (invalid) => {
    const data = { ...signup, ...invalid };
    expect(authSchemas.register.safeParse(data).success).toBe(false);
    expect(authSchemas['confirm-registration'].safeParse({ ...data, code: '001234' }).success).toBe(
      false,
    );
  });
  it('uses the birthday, including a leap birthday, to determine the exact age', () => {
    const now = new Date('2026-02-28T23:59:59Z');
    expect(hasReachedAge('2010-02-28', 16, now)).toBe(true);
    expect(hasReachedAge('2010-03-01', 16, now)).toBe(false);
    expect(hasReachedAge('2008-02-29', 18, now)).toBe(false);
    expect(hasReachedAge('2008-02-29', 18, new Date('2026-03-01T00:00:00Z'))).toBe(true);
  });
});
