import { describe, expect, it } from 'vitest';

import { validateCredentials } from './credential-validation';

describe('auth forms', () => {
  it('only validates visible inputs', () => {
    expect(validateCredentials('forgot', '', '')).toEqual({ email: 'errors.emailRequired' });
    expect(validateCredentials('verify', '', '')).toEqual({});
    expect(validateCredentials('login', 'invalid', '')).toEqual({
      email: 'invalidEmail',
      password: 'errors.passwordRequired',
    });
  });
  it('applies the new password policy on reset, leaving existing passwords usable at login', () => {
    expect(validateCredentials('login', 'reader@example.invalid', 'short')).toEqual({});
    expect(validateCredentials('reset', '', 'short')).toEqual({
      password: 'errors.passwordLength',
    });
    expect(validateCredentials('reset', '', 'a'.repeat(10))).toEqual({});
  });
});
