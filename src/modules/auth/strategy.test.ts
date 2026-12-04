import { describe, expect, it, vi } from 'vitest';

import { installSessionGuard } from './strategy';

import type { Payload } from 'payload';

function guard(user: Record<string, unknown> | null, version: number, secondFactor = false) {
  const token = `header.${Buffer.from(JSON.stringify({ id: 1, collection: 'users', sid: 'session', sessionVersion: version, secondFactor, exp: 9999999999 })).toString('base64url')}.signature`;
  const original = vi.fn().mockResolvedValue({ user });
  const payload = {
    config: { cookiePrefix: 'payload', csrf: [], auth: { jwtOrder: ['Bearer'] } },
    authStrategies: [{ name: 'local-jwt', authenticate: original }],
  } as unknown as Payload;
  installSessionGuard(payload);
  return {
    payload,
    original,
    args: { headers: new Headers({ authorization: `Bearer ${token}` }), payload },
  };
}

describe('Payload JWT session guard', () => {
  it('checks current session version only after built-in signature validation', async () => {
    const valid = guard({ id: 1, sessionVersion: 2 }, 2);
    await expect(valid.payload.authStrategies[0]?.authenticate(valid.args)).resolves.toEqual({
      user: { id: 1, sessionVersion: 2 },
    });
    expect(valid.original).toHaveBeenCalledOnce();
    const revoked = guard({ id: 1, sessionVersion: 3 }, 2);
    await expect(revoked.payload.authStrategies[0]?.authenticate(revoked.args)).resolves.toEqual({
      user: null,
    });
  });
  it.each(['bannedAt', 'deletedAt', 'anonymizedAt'])(
    'rejects %s accounts globally',
    async (field) => {
      const test = guard({ id: 1, sessionVersion: 0, [field]: '2026-12-03' }, 0);
      await expect(test.payload.authStrategies[0]?.authenticate(test.args)).resolves.toEqual({
        user: null,
      });
    },
  );
  it.each(['admin', 'artist'])(
    'requires the signed second factor for %s sessions',
    async (role) => {
      const denied = guard({ id: 1, roles: [role], sessionVersion: 0 }, 0);
      await expect(denied.payload.authStrategies[0]?.authenticate(denied.args)).resolves.toEqual({
        user: null,
      });
      const allowed = guard({ id: 1, roles: [role], sessionVersion: 0 }, 0, true);
      await expect(allowed.payload.authStrategies[0]?.authenticate(allowed.args)).resolves.toEqual({
        user: { id: 1, roles: [role], sessionVersion: 0 },
      });
    },
  );
  it('never promotes an invalid signature or malformed claim into a user', async () => {
    const test = guard(null, 0);
    await expect(test.payload.authStrategies[0]?.authenticate(test.args)).resolves.toEqual({
      user: null,
    });
    const malformed = guard({ id: 1, sessionVersion: 0 }, 0);
    malformed.args.headers.set('authorization', 'Bearer invalid');
    await expect(
      malformed.payload.authStrategies[0]?.authenticate(malformed.args),
    ).resolves.toEqual({ user: null });
  });
});
