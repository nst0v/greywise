import { describe, expect, it } from 'vitest';

import { authSchemas } from '@/modules/auth/schema';

import { hasReachedAge, instagramSchema, telegramHandleSchema } from './personal-data';

describe('social handles in account settings', () => {
  it.each([
    [' @FaN_7 ', 'fan_7'],
    ['QuietFan', 'quietfan'],
    ['@' + 'A'.repeat(32), 'a'.repeat(32)],
    ['  ', ''],
  ])('normalizes Telegram handle %j', (input, expected) => {
    expect(telegramHandleSchema.parse(input)).toBe(expected);
  });
  it.each([
    '@',
    '@@quiet_fan',
    'https://t.me/quiet_fan',
    't.me/quiet_fan',
    '+00000000000',
    '123456789',
    'quiet.fan',
    'quiet fan',
    'фанат',
    '@abc1',
    'quiet_',
    'a'.repeat(33),
  ])('rejects invalid Telegram handle %j', (input) => {
    expect(telegramHandleSchema.safeParse(input).success).toBe(false);
  });
  it('accepts an empty Instagram field and limits handles to 30 characters excluding @', () => {
    expect(instagramSchema.parse('  ')).toBe('');
    expect(instagramSchema.parse('@' + 'A'.repeat(30))).toBe('a'.repeat(30));
    expect(instagramSchema.safeParse('a'.repeat(31)).success).toBe(false);
  });
});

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
