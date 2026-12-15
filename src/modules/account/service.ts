import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createTranslator } from 'next-intl';
import { createLocalReq } from 'payload';

import { portal } from '@/config/portal';
import { loadNamespace } from '@/i18n/messages';
import { auditAuth } from '@/modules/auth/audit';
import { requireUser } from '@/modules/auth/guards';
import { notificationTypes } from '@/modules/schema/community-constants';

import { prepareAvatar } from './avatar';
import { accountNotificationEnabled } from './notification-defaults';
import { hasReachedAge } from './personal-data';
import { canDisconnect } from './policies';
import { loginMethods } from './profile';
import { unsafeProfileText } from './profile-safety';
import { mergeProfilePrivacy } from './profile-visibility';
import { onboardingSchema, profileSchema, providerSchema } from './schemas';

import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import type { z } from 'zod';

export class AccountError extends Error {
  constructor(
    public readonly code: string,
    public readonly status = 400,
  ) {
    super(code);
  }
}

async function lockAccount<T>(
  headers: Headers,
  action: (context: { payload: Payload; user: User; req: PayloadRequest }) => Promise<T>,
) {
  const { payload, user } = await requireUser(headers);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID === null) throw new AccountError('unavailable', 503);
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new AccountError('unavailable', 503);
    const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await transaction.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR UPDATE`);
    const req = await createLocalReq(
      { user, req: { transactionID, context: { authInternal: true } } },
      payload,
    );
    const current = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      req,
      depth: 0,
    });
    const result = await action({ payload, user: current, req });
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

async function ensureNickname(
  payload: Payload,
  user: User,
  req: PayloadRequest,
  nickname: string | undefined,
) {
  if (!nickname || nickname === user.nickname) return;
  const found = await payload.find({
    collection: 'users',
    overrideAccess: true,
    req,
    depth: 0,
    limit: 1,
    select: { nickname: true },
    where: { nickname: { equals: nickname } },
  });
  if (found.totalDocs) throw new AccountError('nickname_taken', 409);
}

export async function getConsentVersions(payload: Payload, locale: Locale) {
  const legal = await payload.find({
    collection: 'pages',
    overrideAccess: false,
    locale,
    fallbackLocale: false,
    depth: 0,
    limit: 2,
    select: { key: true, documentVersion: true },
    where: { key: { in: ['personal-data-consent', 'community-rules'] } },
  });
  const personalData = legal.docs.find(
    (page) => page.key === 'personal-data-consent',
  )?.documentVersion;
  const rules = legal.docs.find((page) => page.key === 'community-rules')?.documentVersion;
  if (!personalData || !rules) throw new AccountError('unavailable', 503);
  return { personalData, rules };
}

async function saveNotificationPreferences(
  payload: Payload,
  user: User,
  req: PayloadRequest,
  preferences: { email: boolean; telegram: boolean } | undefined,
  selected: readonly string[],
) {
  const previous = await payload.find({
    collection: 'notificationPrefs',
    overrideAccess: false,
    req,
    depth: 0,
    limit: 100,
    where: { user: { equals: user.id } },
  });
  const links = await payload.find({
    collection: 'telegramLinks',
    req,
    // Delivery state is server-owned; read only the authenticated account's link.
    overrideAccess: true,
    depth: 0,
    limit: 1,
    select: { enabled: true, linkedAt: true },
    where: { user: { equals: user.id }, enabled: { equals: true }, linkedAt: { exists: true } },
  });
  for (const channel of ['inApp', 'email', 'telegram'] as const) {
    for (const type of notificationTypes) {
      const existing = previous.docs.find((pref) => pref.channel === channel && pref.type === type);
      const enabled = accountNotificationEnabled(
        type,
        channel,
        selected,
        links.totalDocs > 0,
        preferences,
      );
      if (existing)
        await payload.update({
          collection: 'notificationPrefs',
          id: existing.id,
          overrideAccess: true,
          req,
          data: { enabled },
          depth: 0,
        });
      else
        await payload.create({
          collection: 'notificationPrefs',
          overrideAccess: true,
          req,
          data: { user: user.id, channel, type, enabled },
          depth: 0,
        });
    }
  }
}

export async function finishOnboarding(headers: Headers, input: unknown) {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) throw new AccountError('consent_required');
  return lockAccount(headers, async ({ payload, user, req }) => {
    const data = parsed.data;
    if (user.onboardingCompletedAt) return { ok: true, next: `/${user.locale}` } as const;
    await ensureNickname(payload, user, req, data.nickname);
    const versions = await getConsentVersions(payload, data.locale);
    if (
      versions.personalData !== data.consentPdVersion ||
      versions.rules !== data.consentRulesVersion
    )
      throw new AccountError('consent_required');
    const now = new Date().toISOString();
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
      depth: 0,
      data: {
        ...(data.nickname ? { nickname: data.nickname } : {}),
        locale: data.locale,
        currency: data.currency,
        interests: data.interests,
        consentPdAt: now,
        consentRulesAt: now,
        consentPdVersion: versions.personalData,
        consentRulesVersion: versions.rules,
        ageConfirmedAt: now,
        ageConfirmedMinimum: portal.minAge,
        adultConfirmedAt: data.adultConfirmed ? now : null,
        onboardingCompletedAt: now,
      },
    });
    await saveNotificationPreferences(payload, user, req, undefined, data.interests);
    await auditAuth(
      payload,
      user.id,
      'onboarding.completed',
      {
        consentPdVersion: versions.personalData,
        consentRulesVersion: versions.rules,
      },
      req,
    );
    return { ok: true, next: `/${data.locale}` } as const;
  });
}

export async function updateProfile(headers: Headers, input: unknown) {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.path[0] === 'instagram') throw new AccountError('invalidInstagram');
    if (issue?.path[0] === 'telegramHandle') throw new AccountError('invalidTelegramHandle');
    if (issue?.path[0] === 'birthDate')
      throw new AccountError(issue.message === 'tooYoung' ? 'tooYoung' : 'invalidBirthDate');
    throw new AccountError('invalid_input');
  }
  return lockAccount(headers, async ({ payload, user, req }) => {
    const { notificationPreferences, pinnedBadges, adultConfirmed, privacy, visibility, ...data } =
      parsed.data;
    if (data.birthDate && user.birthDate && data.birthDate !== user.birthDate)
      throw new AccountError('invalidBirthDate');
    const birthDate = user.birthDate || data.birthDate;
    if (
      birthDate &&
      (adultConfirmed ?? user.adultConfirmedAt) &&
      !hasReachedAge(birthDate, portal.adultAge)
    )
      throw new AccountError('forbidden', 403);
    const privacyPatch = mergeProfilePrivacy(user, { ...data, privacy, visibility });
    if (!privacyPatch) throw new AccountError('invalid_input');
    await ensureNickname(payload, user, req, data.nickname);
    if (await unsafeProfileText(payload, req, data, user)) throw new AccountError('unsafe_profile');
    if (pinnedBadges?.length) {
      const owned = await payload.find({
        collection: 'userBadges',
        overrideAccess: false,
        req,
        depth: 0,
        limit: 3,
        where: {
          and: [
            { user: { equals: user.id } },
            { id: { in: pinnedBadges } },
            { revokedAt: { exists: false } },
          ],
        },
      });
      if (owned.totalDocs !== pinnedBadges.length) throw new AccountError('invalid_input');
    }
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      req,
      user,
      data: {
        ...data,
        ...privacyPatch,
        ...(data.birthDate ? { birthYear: Number(data.birthDate.slice(0, 4)) } : {}),
        ...(data.instagram === '' ? { instagram: null } : {}),
        ...(data.telegramHandle === '' ? { telegramHandle: null } : {}),
        ...(pinnedBadges ? { pinnedBadges } : {}),
      },
      depth: 0,
    });
    if (adultConfirmed !== undefined && adultConfirmed !== Boolean(user.adultConfirmedAt)) {
      if (!user.onboardingCompletedAt) throw new AccountError('consent_required');
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        req,
        data: { adultConfirmedAt: adultConfirmed ? new Date().toISOString() : null },
        depth: 0,
      });
      await auditAuth(
        payload,
        user.id,
        adultConfirmed ? 'adult.confirmed' : 'adult.revoked',
        { age: portal.adultAge },
        req,
      );
    }
    if (notificationPreferences)
      await saveNotificationPreferences(
        payload,
        user,
        req,
        notificationPreferences,
        data.interests ?? user.interests ?? [],
      );
    await auditAuth(payload, user.id, 'profile.updated', {}, req);
    return { ok: true } as const;
  });
}

// A valid club name can contain Latin letters. It isn't localized editorial copy.
async function avatarMetadata(locale: Locale, uploadedBy: number) {
  const auth = await loadNamespace(locale, 'auth');
  const t = createTranslator({ locale, messages: { auth }, namespace: 'auth' });
  return { alt: t('avatarAlt'), uploadedBy };
}

export async function saveAvatar(headers: Headers, file: File, crop: unknown) {
  if (file.size > 2 * 1024 * 1024) throw new AccountError('invalid_avatar');
  const prepared = await prepareAvatar(
    { data: Buffer.from(await file.arrayBuffer()), mimetype: file.type, size: file.size },
    crop,
  );
  if (!prepared.ok) throw new AccountError(prepared.error);
  const { payload, user, req } = await requireUser(headers);
  const media = await payload.create({
    collection: 'media',
    overrideAccess: true,
    req,
    locale: user.locale,
    data: await avatarMetadata(user.locale, user.id),
    file: {
      data: prepared.large,
      mimetype: 'image/webp',
      name: `avatar-${user.id}-${crypto.randomUUID()}.webp`,
      size: prepared.large.length,
    },
    depth: 0,
  });
  try {
    const otherLocale = user.locale === 'ru' ? 'uk' : 'ru';
    await payload.update({
      collection: 'media',
      id: media.id,
      overrideAccess: true,
      req,
      locale: otherLocale,
      data: await avatarMetadata(otherLocale, user.id),
      depth: 0,
    });
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      req,
      user,
      data: { avatar: media.id },
      context: { authInternal: true },
      depth: 0,
    });
  } catch (error) {
    await payload.delete({ collection: 'media', id: media.id, overrideAccess: true, req });
    throw error;
  }
  return { ok: true, avatarUrl: media.url } as const;
}

export async function disconnectProvider(headers: Headers, input: unknown) {
  const parsed = providerSchema.safeParse(input);
  if (!parsed.success) throw new AccountError('invalid_input');
  return lockAccount(headers, async ({ payload, user, req }) => {
    const { provider } = parsed.data;
    if (!canDisconnect(loginMethods(user), provider)) throw new AccountError('last_login_method');
    const data =
      provider === 'email'
        ? { emailLoginEnabled: false }
        : provider === 'telegram'
          ? { telegramId: null, telegramUsername: null }
          : { vkId: null };
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
      data,
      depth: 0,
    });
    if (provider !== 'email')
      await payload.delete({
        collection: 'socialAccounts',
        overrideAccess: true,
        req,
        where: { and: [{ user: { equals: user.id } }, { provider: { equals: provider } }] },
      });
    await auditAuth(payload, user.id, 'provider.disconnected', { provider }, req);
    return { ok: true } as const;
  });
}

export async function requestDeletion(headers: Headers) {
  return lockAccount(headers, async ({ payload, user, req }) => {
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
      data: { deletedAt: new Date().toISOString() },
      depth: 0,
    });
    const transactionID = await req.transactionID;
    const session = transactionID ? payload.db.sessions?.[String(transactionID)] : undefined;
    if (!session) throw new AccountError('unavailable', 503);
    const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await transaction.execute(
      sql`UPDATE users SET session_version=coalesce(session_version,0)+1 WHERE id=${user.id}`,
    );
    await payload.db.updateOne({
      collection: 'users',
      id: user.id,
      req,
      data: { sessions: [] },
      returning: false,
    });
    await auditAuth(payload, user.id, 'account.deletion_requested', {}, req);
    return { ok: true } as const;
  });
}

export async function requestExport(headers: Headers) {
  const { payload, user, req } = await requireUser(headers);
  if (!user.emailLoginEnabled || !user._verified) throw new AccountError('verified_email_required');
  const job = await payload.jobs.queue({
    task: 'account-export',
    input: { userId: user.id },
    overrideAccess: true,
    req,
  });
  await auditAuth(payload, user.id, 'account.export_requested');
  return { ok: true, jobId: job.id } as const;
}

export type ProfileInput = z.infer<typeof profileSchema>;
