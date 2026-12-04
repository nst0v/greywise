import { describe, expect, it } from 'vitest';

import {
  decryptTotp,
  encryptTotp,
  newTotpSecret,
  recoveryHash,
  totpCode,
  verifyTotp,
} from './totp';

const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
describe('TOTP', () => {
  it('matches the RFC 6238 SHA1 vector at six digits', () => {
    expect(totpCode(secret, 1)).toBe('287082');
    expect(verifyTotp(secret, '287082', -1, 59_000)).toBe(1);
  });
  it('allows one clock step, rejects replay and malformed input', () => {
    expect(verifyTotp(secret, totpCode(secret, 11), -1, 300_000)).toBe(11);
    expect(verifyTotp(secret, totpCode(secret, 10), 10, 300_000)).toBeNull();
    expect(verifyTotp(secret, '12345', -1, 300_000)).toBeNull();
    expect(verifyTotp(secret, totpCode(secret, 12), -1, 300_000)).toBeNull();
  });
  it('encrypts randomized secrets and authenticates stored ciphertext', () => {
    const generated = newTotpSecret();
    expect(generated).toMatch(/^[A-Z2-7]{32}$/u);
    const encrypted = encryptTotp(generated, 'application-secret');
    expect(encrypted).not.toContain(generated);
    expect(decryptTotp(encrypted, 'application-secret')).toBe(generated);
    expect(() => decryptTotp(encrypted, 'another-secret')).toThrow();
    expect(recoveryHash('ABCD-1234')).toBe(recoveryHash('abcd1234'));
  });
});
