import { randomInt } from 'node:crypto';

import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { beginImpersonation, endImpersonation } from '@/modules/admin-safety/impersonation';
import {
  beginSecondFactor,
  completeSecondFactor,
  secondFactorDetails,
} from '@/modules/admin-safety/second-factor';
import { totpCode } from '@/modules/admin-safety/totp';
import { handleNativeLogin } from '@/modules/auth/native-endpoints';
import { issueSession, revokeAllSessions } from '@/modules/auth/sessions';
import { editSiteSettings } from '@/modules/settings/access';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const fixtures: { user: User; password: string; cookie?: string; recovery?: string[] }[] = [];
const browser = (cookie = '') =>
  new Headers({ origin: env.NEXT_PUBLIC_SITE_URL, cookie: cookie.split(';')[0] ?? '' });
function fixture(index: number) {
  const result = fixtures[index];
  if (!result) throw new Error('Missing fixture');
  return result;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const role of ['admin', 'artist', 'moderator', 'fan'] as const) {
    const data = userFactory('ru', randomInt(100_000_000, 900_000_000), role);
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data,
    });
    fixtures.push({ user, password: data.password });
  }
});
afterAll(async () => {
  for (const { user } of fixtures.reverse()) {
    await payload.delete({
      collection: 'authAuditLogs',
      where: { user: { equals: user.id } },
      overrideAccess: true,
    });
    await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  }
  await payload.destroy();
});
describe('staff second factor and support', () => {
  it.each([0, 1])(
    'enforces enrollment before native role %i gets an authenticated token',
    async (index) => {
      const account = fixture(index);
      await expect(issueSession(payload, account.user, false, browser())).rejects.toMatchObject({
        code: 'secondFactorRequired',
      });
      const req = await createLocalReq(
        {
          req: {
            headers: browser(),
            data: { email: account.user.email, password: account.password },
          },
        },
        payload,
      );
      const response = await handleNativeLogin(req);
      const result = (await response.json()) as {
        secondFactorRequired?: boolean;
        token?: string;
        user?: unknown;
      };
      expect(result.secondFactorRequired).toBe(true);
      expect(result.token).toBeUndefined();
      expect(result.user).toBeUndefined();
      const challengeHeaders = browser(response.headers.get('set-cookie') ?? '');
      const details = await secondFactorDetails(payload, challengeHeaders);
      expect(details.enrollment).toBe(true);
      if (!details.secret) throw new Error('Expected enrollment key');
      await expect(completeSecondFactor(payload, browser(), '000000')).rejects.toMatchObject({
        code: 'expired',
      });
      await expect(
        completeSecondFactor(payload, challengeHeaders, 'invalid'),
      ).rejects.toMatchObject({ code: 'credentials' });
      const verified = await completeSecondFactor(
        payload,
        challengeHeaders,
        totpCode(details.secret, Math.floor(Date.now() / 30_000)),
      );
      account.cookie = verified.cookie;
      account.recovery = verified.body.recoveryCodes;
      expect(account.recovery).toHaveLength(10);
      const authenticated = await payload.auth({ headers: browser(verified.cookie) });
      expect(authenticated.user?.id).toBe(account.user.id);
      await expect(completeSecondFactor(payload, challengeHeaders, '000000')).rejects.toMatchObject(
        { code: 'expired' },
      );
      const exposed = await payload.findByID({
        collection: 'users',
        id: account.user.id,
        overrideAccess: false,
        user: authenticated.user,
        depth: 0,
      });
      expect(exposed).not.toHaveProperty('totpSecret');
      expect(exposed).not.toHaveProperty('totpRecoveryHashes');
    },
  );
  it('uses a recovery code once and binds challenges to the password/session version', async () => {
    const account = fixture(1);
    const code = account.recovery?.[0];
    if (!code) throw new Error('Expected recovery code');
    const challenge = await beginSecondFactor(payload, account.user, false);
    await completeSecondFactor(payload, browser(challenge.cookie), code);
    const replay = await beginSecondFactor(payload, account.user, false);
    await expect(completeSecondFactor(payload, browser(replay.cookie), code)).rejects.toMatchObject(
      { code: 'credentials' },
    );
    await revokeAllSessions(payload, account.user);
    await expect(
      completeSecondFactor(payload, browser(replay.cookie), account.recovery?.[1] ?? ''),
    ).rejects.toMatchObject({ code: 'expired' });
  });
  it('keeps moderators out of settings and support', async () => {
    const moderator = fixture(2).user;
    const session = await issueSession(payload, moderator, false, browser());
    const req = await createLocalReq({ user: moderator }, payload);
    expect(await editSiteSettings({ req })).toBe(false);
    await expect(
      beginImpersonation(browser(session.cookie), fixture(3).user.id, 'Support fixture'),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('audits support, prevents staff impersonation, restores the administrator and revokes delegated access', async () => {
    const admin = fixture(0);
    const target = fixture(3).user;
    if (!admin.cookie) throw new Error('Expected verified administrator');
    await expect(
      beginImpersonation(browser(admin.cookie), fixture(2).user.id, 'Support fixture'),
    ).rejects.toMatchObject({ status: 403 });
    const impersonation = await beginImpersonation(
      browser(admin.cookie),
      target.id,
      'Checking a synthetic support request',
    );
    const supportHeaders = browser(impersonation.cookie);
    supportHeaders.set(
      'cookie',
      `${supportHeaders.get('cookie')}; ${impersonation.extraCookies[0]?.split(';')[0] ?? ''}`,
    );
    expect((await payload.auth({ headers: supportHeaders })).user?.id).toBe(target.id);
    await payload.db.updateOne({
      collection: 'users',
      id: target.id,
      data: { bannedAt: new Date().toISOString() },
      returning: false,
    });
    expect((await payload.auth({ headers: supportHeaders })).user).toBeNull();
    const restored = await endImpersonation(supportHeaders);
    await payload.db.updateOne({
      collection: 'users',
      id: target.id,
      data: { bannedAt: null },
      returning: false,
    });
    expect((await payload.auth({ headers: browser(restored.cookie) })).user?.id).toBe(
      admin.user.id,
    );
    expect((await payload.auth({ headers: browser(impersonation.cookie) })).user).toBeNull();
    const again = await beginImpersonation(
      browser(admin.cookie),
      target.id,
      'Checking administrator revocation',
    );
    await revokeAllSessions(payload, admin.user);
    expect((await payload.auth({ headers: browser(again.cookie) })).user).toBeNull();
    const logs = await payload.find({
      collection: 'authAuditLogs',
      where: {
        user: { equals: admin.user.id },
        action: { in: ['impersonationStarted', 'impersonationEnded'] },
      },
      overrideAccess: true,
      depth: 0,
    });
    expect(logs.totalDocs).toBe(3);
  });
  it('limits second-factor guesses per account across challenges', async () => {
    const fresh = await payload.findByID({
      collection: 'users',
      id: fixture(0).user.id,
      overrideAccess: true,
      depth: 0,
    });
    const challenge = await beginSecondFactor(payload, fresh, false);
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(
        completeSecondFactor(payload, browser(challenge.cookie), 'invalid'),
      ).rejects.toBeInstanceOf(Error);
    }
    await expect(
      completeSecondFactor(payload, browser(challenge.cookie), 'invalid'),
    ).rejects.toMatchObject({ code: 'rateLimit', status: 429 });
  });
});
