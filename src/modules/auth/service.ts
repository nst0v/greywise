import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor } from '@/modules/admin-safety/second-factor';

import { connectEmail, verifyLinkedEmail } from './email-link';
import { AuthError } from './errors';
import { requireUser } from './guards';
import { authenticatePassword } from './local-login';
import { assertSafePassword } from './password';
import { issueTelegramTicket, providerNext } from './providers';
import { checkAuthRateLimit } from './rate-limit';
import { confirmRegistration, requestRegistrationCode } from './registration';
import { authSchemas } from './schema';
import { issueSession, lockAuthUser, logoutSession } from './sessions';
import { verifyTelegramLogin } from './telegram';
import { pollTelegramChallenge, startTelegramChallenge } from './telegram-deeplink';

import type { AuthAction } from './schema';

export async function runAuthAction(action: AuthAction, input: unknown, headers: Headers) {
  const validated = authSchemas[action].safeParse(input);
  if (!validated.success) {
    if (action === 'register' || action === 'confirm-registration') {
      const problem = validated.error.issues[0];
      switch (problem?.path[0]) {
        case 'birthDate':
          throw new AuthError(problem.message === 'tooYoung' ? 'tooYoung' : 'invalidBirthDate');
        case 'nickname':
          throw new AuthError('invalidNickname');
        case 'instagram':
          throw new AuthError('invalidInstagram');
        case 'passwordConfirm':
          throw new AuthError('passwordMismatch');
        case 'consentPd':
        case 'consentRules':
        case 'consentPdVersion':
        case 'consentRulesVersion':
          throw new AuthError('rulesRequired');
      }
    }
    throw new AuthError('validation');
  }
  const email =
    'email' in validated.data && typeof validated.data.email === 'string'
      ? validated.data.email
      : undefined;
  await checkAuthRateLimit(
    headers,
    email,
    action === 'telegram-poll' ? 60 : 5,
    action === 'logout' ? 'logout' : undefined,
  );
  const payload = await getPayloadClient();
  if (action === 'register')
    return requestRegistrationCode(payload, authSchemas.register.parse(input));
  if (action === 'confirm-registration')
    return confirmRegistration(payload, authSchemas['confirm-registration'].parse(input), headers);
  if (action === 'connect-email')
    return connectEmail(authSchemas['connect-email'].parse(input), headers);
  if (action === 'login') {
    const data = authSchemas.login.parse(input);
    try {
      const user = await authenticatePassword(
        payload,
        { email: data.email, password: data.password },
        headers,
      );
      if (needsSecondFactor(user)) return beginSecondFactor(payload, user, data.remember);
      const session = await issueSession(payload, user, data.remember, headers);
      return { body: { ok: true, next: `/${data.locale}/account` }, cookie: session.cookie };
    } catch (error) {
      if (error instanceof AuthError) throw error;
      if (error instanceof Error && error.name === 'UnverifiedEmail')
        throw new AuthError('unverified', 401);
      throw new AuthError('credentials', 401);
    }
  }
  if (action === 'forgot') {
    const data = authSchemas.forgot.parse(input);
    const existing = await payload.find({
      collection: 'users',
      where: {
        email: { equals: data.email },
        emailLoginEnabled: { equals: true },
        anonymizedAt: { exists: false },
      },
      overrideAccess: true,
      limit: 1,
      depth: 0,
    });
    if (existing.docs.length)
      await payload.forgotPassword({
        collection: 'users',
        data: { email: data.email },
        disableEmail: false,
      });
    return { body: { ok: true, sent: true } };
  }
  if (action === 'verify') {
    const data = authSchemas.verify.parse(input);
    try {
      if (data.token.startsWith('email-link.')) await verifyLinkedEmail(payload, data.token);
      else await payload.verifyEmail({ collection: 'users', token: data.token });
    } catch {
      throw new AuthError('expired');
    }
    return { body: { ok: true, next: `/${data.locale}/auth/login?verified=1` } };
  }
  if (action === 'reset') {
    const data = authSchemas.reset.parse(input);
    await assertSafePassword(data.password);
    try {
      const matches = await payload.find({
        collection: 'users',
        where: { resetPasswordToken: { equals: data.token } },
        overrideAccess: true,
        depth: 0,
        limit: 1,
      });
      const target = matches.docs[0];
      if (!target) throw new AuthError('expired');
      const result = await lockAuthUser(payload, target.id, async (_user, req, transaction) => {
        req.context.skipPasswordBreachCheck = true;
        req.context.authPasswordReset = true;
        const reset = await payload.resetPassword({
          collection: 'users',
          data: { password: data.password, token: data.token },
          overrideAccess: false,
          req,
        });
        await transaction.execute(
          sql`UPDATE users SET session_version=coalesce(session_version,0)+1 WHERE id=${target.id}`,
        );
        await payload.db.updateOne({
          collection: 'users',
          id: target.id,
          data: { sessions: [] },
          req,
          returning: false,
        });
        return reset;
      });
      if (result.user && !result.user._verified)
        return { body: { ok: true, next: `/${data.locale}/auth/login` } };
      return { body: { ok: true, next: `/${data.locale}/auth/login?reset=1` } };
    } catch (error) {
      if (error instanceof AuthError) throw error;
      throw new AuthError('expired');
    }
  }
  if (action === 'logout') {
    const data = authSchemas.logout.parse(input);
    const context = await requireUser(headers);
    const session = await logoutSession(context.payload, context.user, headers);
    return { body: { ok: true, next: `/${data.locale}` }, cookie: session.cookie };
  }
  if (action === 'telegram') {
    const data = authSchemas.telegram.parse(input);
    if (!env.TELEGRAM_BOT_TOKEN) throw new AuthError('unavailable', 503);
    const linkUser = data.link ? (await requireUser(headers)).user : undefined;
    const identity = await verifyTelegramLogin(
      data.telegram,
      env.TELEGRAM_BOT_TOKEN,
      await getReadyRedis(),
    );
    const ticket = await issueTelegramTicket({
      id: String(identity.id),
      username: identity.username,
      locale: data.locale,
      ...(linkUser ? { linkUserId: linkUser.id } : {}),
    });
    const telegramHeaders = new Headers({
      'x-telegram-auth-ticket': ticket,
      DisableAutologin: 'true',
    });
    const { user } = await payload.auth({ headers: telegramHeaders });
    if (!user) throw new AuthError('invalidTelegram', 401);
    if (data.link) return { body: { ok: true, next: providerNext(data.locale, user, true) } };
    if (needsSecondFactor(user)) return beginSecondFactor(payload, user, true);
    const session = await issueSession(payload, user, true, headers);
    return { body: { ok: true, next: providerNext(data.locale, user) }, cookie: session.cookie };
  }
  if (action === 'telegram-start')
    return startTelegramChallenge(authSchemas['telegram-start'].parse(input), headers);
  return pollTelegramChallenge(authSchemas['telegram-poll'].parse(input), headers);
}
