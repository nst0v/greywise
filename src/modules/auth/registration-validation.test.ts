import { describe, expect, it } from 'vitest';

import {
  registrationServerError,
  validateRegistration,
  validateRegistrationCode,
} from './registration-validation';
import { authSchemas } from './schema';

const signup = {
  email: 'fan@example.invalid',
  nickname: 'Ніч_11',
  birthDate: '2000-02-29',
  password: 'a'.repeat(10),
  passwordConfirm: 'a'.repeat(10),
  consentPd: true,
  consentRules: true,
  consentPdVersion: 'notice-1',
  consentRulesVersion: 'rules-1',
};

describe('registration field feedback', () => {
  it('accepts a leap birthday, optional social details and a leading zero in the code', () => {
    expect(validateRegistration(signup)).toEqual({});
    expect(validateRegistration({ ...signup, instagram: '@City_7', gender: 'female' })).toEqual({});
    expect(validateRegistrationCode('012345')).toEqual({});
    expect(
      authSchemas['confirm-registration'].safeParse({ ...signup, code: '012345' }).success,
    ).toBe(true);
  });

  it('reports all required fields together, including each consent separately', () => {
    expect(
      validateRegistration({
        ...signup,
        email: '',
        nickname: '  ',
        birthDate: '',
        password: '',
        passwordConfirm: '',
        consentPd: false,
        consentRules: false,
      }),
    ).toEqual({
      email: 'errors.emailRequired',
      nickname: 'errors.nicknameRequired',
      birthDate: 'errors.birthDateRequired',
      password: 'errors.passwordRequired',
      passwordConfirm: 'errors.passwordConfirmRequired',
      consentPd: 'errors.consentPdRequired',
      consentRules: 'errors.consentRulesRequired',
    });
  });

  it('checks both passwords even when another field fails a non-continuable check', () => {
    expect(
      validateRegistration({
        ...signup,
        email: 'fan@',
        nickname: 'Admin',
        birthDate: '2001-02-29',
        password: 'short',
        passwordConfirm: 'different',
        instagram: 'https://example.invalid/',
        consentRules: false,
      }),
    ).toEqual({
      email: 'invalidEmail',
      nickname: 'errors.invalidNickname',
      birthDate: 'errors.invalidBirthDate',
      password: 'errors.passwordLength',
      passwordConfirm: 'errors.passwordMismatch',
      instagram: 'errors.invalidInstagram',
      consentRules: 'errors.consentRulesRequired',
    });
  });

  it.each([
    ['2000-02-', 'errors.invalidBirthDate'],
    ['1899-12-31', 'errors.invalidBirthDate'],
    ['2999-01-01', 'errors.invalidBirthDate'],
    [new Date().toISOString().slice(0, 10), 'errors.tooYoung'],
  ])('matches the server date policy for %s', (birthDate, message) => {
    const data = { ...signup, birthDate };
    expect(validateRegistration(data)).toEqual({ birthDate: message });
    expect(authSchemas.register.safeParse(data).success).toBe(false);
  });

  it.each(['', '12345', '12-345', '1234567'])(
    'blocks a malformed code %j before submission',
    (code) => {
      expect(validateRegistrationCode(code)).toEqual({
        code: code ? 'errors.codeFormat' : 'errors.codeRequired',
      });
      expect(authSchemas['confirm-registration'].safeParse({ ...signup, code }).success).toBe(
        false,
      );
    },
  );

  it('keeps global errors separate from field-specific server failures', () => {
    expect(registrationServerError('nicknameTaken')).toEqual({ nickname: 'errors.nicknameTaken' });
    expect(registrationServerError('breachedPassword')).toEqual({
      password: 'errors.breachedPassword',
    });
    expect(registrationServerError('invalidCode')).toEqual({ code: 'errors.invalidCode' });
    expect(registrationServerError('rulesRequired')).toBeUndefined();
    expect(registrationServerError('rateLimit')).toBeUndefined();
  });
});
