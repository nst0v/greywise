import { randomBytes, randomUUID } from 'node:crypto';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getStorage } from '@/lib/s3';
import { anonymizeAccount, buildAccountExport } from '@/modules/account/lifecycle';
import { getAccountSettings, getPublicProfile } from '@/modules/account/profile';
import {
  disconnectProvider,
  finishOnboarding,
  getConsentVersions,
  requestDeletion,
  saveAvatar,
  updateProfile,
} from '@/modules/account/service';
import { runAuthAction } from '@/modules/auth/service';
import { defaultPreference } from '@/modules/notifications/model';

import { deleteFixtureAccounts } from '../helpers/account-fixtures';
import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
const refs: { collection: CollectionSlug; id: number }[] = [];
const userIds: number[] = [];
const privateObjects: string[] = [];
const password = randomBytes(32).toString('base64url');
async function createFan() {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: {
      nickname: `account_${suffix}`,
      email: `account-${suffix}@example.invalid`,
      password,
      locale: 'uk',
      timezone: 'Europe/Kyiv',
      roles: ['fan'],
      emailLoginEnabled: true,
      _verified: true,
    },
    depth: 0,
  });
  userIds.push(user.id);
  return user;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
}, 30_000);
afterAll(async () => {
  if (!payload) return;
  try {
    for (const ref of refs.reverse())
      await payload.delete({
        ...ref,
        overrideAccess: true,
        depth: 0,
        context: { badgesInternal: true },
      });
    await deleteFixtureAccounts(payload, userIds);
  } finally {
    for (const key of privateObjects)
      await getStorage().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: key }));
    await payload.destroy();
  }
}, 60_000);

describe('fan account PostgreSQL and S3 lifecycle', () => {
  it('saves a bilingual avatar for a valid Latin club name without publishing the name in alt text', async () => {
    const user = await createFan();
    const session = await issueSession(payload, user, false, new Headers());
    const headers = new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    const data = await sharp({
      create: { width: 128, height: 128, channels: 3, background: '#ccc' },
    })
      .png()
      .toBuffer();
    const file = new File([new Uint8Array(data)], 'avatar.png', { type: 'image/png' });
    await expect(saveAvatar(new Headers(), file, {})).rejects.toMatchObject({ status: 401 });
    await expect(saveAvatar(headers, file, {})).resolves.toMatchObject({ ok: true });
    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
      select: { avatar: true },
    });
    if (typeof stored.avatar !== 'number') throw new Error('Missing avatar');
    refs.push({ collection: 'media', id: stored.avatar });
    for (const [locale, alt] of [
      ['ru', 'Фото профиля'],
      ['uk', 'Світлина профілю'],
    ] as const) {
      const media = await payload.findByID({
        collection: 'media',
        id: stored.avatar,
        depth: 0,
        locale,
        fallbackLocale: false,
      });
      expect(media).toMatchObject({ alt, uploadedBy: user.id });
    }
  }, 30_000);

  it('lets an existing fan reach settings without silently supplying a birthday or accepting terms', async () => {
    const user = await createFan();
    const headers = new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
    await expect(getAccountSettings(headers)).rejects.toMatchObject({ status: 401 });
    const result = await runAuthAction(
      'login',
      { email: user.email, password, locale: 'uk' },
      headers,
    );
    expect(result.body).toEqual({ ok: true, next: '/uk/account' });
    if (!('cookie' in result) || typeof result.cookie !== 'string')
      throw new Error('Missing session after password login');
    headers.set('cookie', result.cookie.split(';')[0] ?? '');
    const settings = await getAccountSettings(headers);
    expect(settings.user).toMatchObject({
      nickname: user.nickname,
      birthDate: '',
      instagram: '',
      telegramHandle: '',
      gender: 'unspecified',
      onboardingCompletedAt: null,
    });
    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
    });
    for (const key of ['consentPdAt', 'consentRulesAt', 'ageConfirmedAt', 'birthDate'] as const) {
      expect(stored[key] ?? null).toBeNull();
    }
    await updateProfile(headers, {
      birthDate: '2000-02-29',
      gender: 'male',
      instagram: '@Old_Profile',
    });
    await updateProfile(headers, { telegramHandle: '@Quiet_Chat' });
    await expect(updateProfile(headers, { birthDate: '2000-03-01' })).rejects.toMatchObject({
      code: 'invalidBirthDate',
    });
    expect((await getAccountSettings(headers)).user).toMatchObject({
      birthDate: '2000-02-29',
      gender: 'male',
      instagram: 'old_profile',
      telegramHandle: 'quiet_chat',
      onboardingCompletedAt: null,
    });
    await updateProfile(headers, { telegramHandle: '' });
    const cleared = await getAccountSettings(headers);
    expect(cleared.user).toMatchObject({ instagram: 'old_profile', telegramHandle: '' });
    expect(cleared.providers.telegram).toBe(false);
    await runAuthAction('logout', { locale: 'uk' }, headers);
    await expect(getAccountSettings(headers)).rejects.toMatchObject({ status: 401 });
  }, 30_000);

  it('keeps individual sharing choices across simultaneous profile and privacy saves', async () => {
    const user = await createFan();
    const session = await issueSession(payload, user, false, new Headers());
    const headers = new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    const visibility = {
      showInstagram: true,
      showTelegramHandle: true,
      showBirthDate: true,
      showGender: true,
    };
    const privacy = { publicProfile: true, showBadges: false, showUploads: false, showCity: true };
    await expect(updateProfile(new Headers(), { visibility })).rejects.toMatchObject({
      status: 401,
    });
    await expect(updateProfile(headers, { visibility })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    await updateProfile(headers, {
      instagram: '@Test_Photo',
      telegramHandle: '@Test_Chat',
      gender: 'female',
      birthDate: '2000-02-29',
      visibility: { showBirthDate: true },
    });
    expect(await getPublicProfile(user.nickname, 'ru')).toBeNull();
    await Promise.all([
      updateProfile(headers, { privacy }),
      updateProfile(headers, {
        visibility: { showInstagram: true, showTelegramHandle: true, showGender: true },
      }),
    ]);
    expect((await getAccountSettings(headers)).user).toMatchObject({ privacy, visibility });
    const shared = await getPublicProfile(user.nickname, 'uk');
    expect(shared).toMatchObject({
      instagram: 'test_photo',
      telegramHandle: 'test_chat',
      gender: 'female',
      birthday: '02-29',
    });
    for (const key of ['birthDate', 'birthYear', 'telegramId', 'telegramUsername'])
      expect(shared).not.toHaveProperty(key);

    await updateProfile(headers, {
      telegramHandle: '',
      gender: 'unspecified',
      visibility: { showBirthDate: false },
    });
    const reduced = await getPublicProfile(user.nickname, 'ru');
    expect(reduced?.instagram).toBe('test_photo');
    for (const key of ['birthday', 'telegramHandle', 'gender'])
      expect(reduced).not.toHaveProperty(key);
    await updateProfile(headers, { telegramHandle: '@Next_Chat', gender: 'male' });
    expect((await getAccountSettings(headers)).user.visibility).toEqual({
      showInstagram: true,
      showTelegramHandle: false,
      showBirthDate: false,
      showGender: false,
    });
    await updateProfile(headers, { privacy: { ...privacy, publicProfile: false } });
    expect(await getPublicProfile(user.nickname, 'uk')).toBeNull();
  }, 30_000);

  it('requires a valid session and current legal consents, then stores notification defaults and respects public privacy', async () => {
    const user = await createFan();
    const session = await issueSession(payload, user, true, new Headers());
    const headers = new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    const versions = await getConsentVersions(payload, 'uk');
    const input = {
      locale: 'uk',
      currency: 'UAH',
      interests: ['music', 'courses'],
      consentPd: true,
      consentRules: true,
      ageConfirmed: true,
      adultConfirmed: false,
      consentPdVersion: versions.personalData,
      consentRulesVersion: versions.rules,
    };
    await expect(finishOnboarding(new Headers(), input)).rejects.toMatchObject({ status: 401 });
    await expect(finishOnboarding(headers, { ...input, consentPd: false })).rejects.toMatchObject({
      code: 'consent_required',
    });
    await expect(
      finishOnboarding(headers, { ...input, consentRulesVersion: 'unseen-version' }),
    ).rejects.toMatchObject({ code: 'consent_required' });
    expect(await finishOnboarding(headers, input)).toEqual({ ok: true, next: '/uk' });
    const current = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(current).toMatchObject({
      consentPdVersion: versions.personalData,
      consentRulesVersion: versions.rules,
      ageConfirmedMinimum: 16,
      adultConfirmedAt: null,
    });
    expect(current.consentPdAt).toBeTruthy();
    expect(current.onboardingCompletedAt).toBeTruthy();
    const settings = await getAccountSettings(headers);
    expect(settings.user.interests).toEqual(['music', 'courses']);
    expect(settings.providers.email).toBe(true);
    const preferences = await payload.find({
      collection: 'notificationPrefs',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      where: { user: { equals: user.id } },
    });
    expect(
      preferences.docs.find((pref) => pref.channel === 'inApp' && pref.type === 'release')?.enabled,
    ).toBe(true);
    expect(
      preferences.docs.find((pref) => pref.channel === 'inApp' && pref.type === 'event')?.enabled,
    ).toBe(false);
    expect(
      preferences.docs
        .filter((pref) => pref.channel === 'email')
        .every((pref) => pref.enabled === defaultPreference(pref.type, 'email')),
    ).toBe(true);
    expect(await getPublicProfile(user.nickname, 'uk')).toBeNull();
    await updateProfile(headers, {
      bio: 'Тестовий профіль',
      privacy: { publicProfile: true, showBadges: true, showUploads: true, showCity: false },
    });
    await updateProfile(headers, { adultConfirmed: true });
    expect(
      (await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true, depth: 0 }))
        .adultConfirmedAt,
    ).toBeTruthy();
    await updateProfile(headers, { adultConfirmed: false });
    expect(
      (await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true, depth: 0 }))
        .adultConfirmedAt,
    ).toBeNull();
    const visible = await getPublicProfile(user.nickname, 'uk');
    expect(visible).toMatchObject({ nickname: user.nickname, bio: 'Тестовий профіль' });
    expect(visible).not.toHaveProperty('email');
    expect(visible).not.toHaveProperty('sessions');
    await expect(disconnectProvider(headers, { provider: 'email' })).rejects.toMatchObject({
      code: 'last_login_method',
    });
    await expect(updateProfile(headers, { roles: ['admin'] })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    await expect(updateProfile(headers, { pinnedBadges: [9999999] })).rejects.toMatchObject({
      code: 'invalid_input',
    });
  }, 60_000);

  it('reactivates a soft-deleted fan on valid login and invalidates previous sessions', async () => {
    const user = await createFan();
    const initial = await issueSession(payload, user, true, new Headers());
    const originalCookie = initial.cookie.split(';')[0] ?? '';
    await requestDeletion(
      new Headers({ cookie: originalCookie, origin: env.NEXT_PUBLIC_SITE_URL }),
    );
    expect(
      (
        await payload.auth({
          headers: new Headers({ cookie: originalCookie, origin: env.NEXT_PUBLIC_SITE_URL }),
        })
      ).user,
    ).toBeNull();
    const result = await payload.login({
      collection: 'users',
      data: { email: user.email, password },
      overrideAccess: false,
      depth: 0,
    });
    expect(result.user?.deletedAt).toBeNull();
    expect(result.user?.id).toBe(user.id);
    const after = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(after.deletedAt).toBeNull();
    const auth = await payload.auth({
      headers: new Headers({ cookie: originalCookie, origin: env.NEXT_PUBLIC_SITE_URL }),
    });
    expect(auth.user).toBeNull();
  }, 30_000);

  it('keeps content and payment records while wiping personal fields after the full grace period', async () => {
    const user = await createFan();
    const upload = await payload.create({
      collection: 'fanUploads',
      overrideAccess: true,
      data: {
        author: user.id,
        kind: 'text',
        source: 'upload',
        language: 'uk',
        caption: 'Тестова робота',
        status: 'approved',
      },
      depth: 0,
    });
    refs.push({ collection: 'fanUploads', id: upload.id });
    const payment = await payload.create({
      collection: 'payments',
      overrideAccess: true,
      data: {
        user: user.id,
        provider: 'fake',
        idempotencyKey: randomUUID(),
        amount: 100,
        currency: 'UAH',
        status: 'succeeded',
      },
      depth: 0,
    });
    refs.push({ collection: 'payments', id: payment.id });
    const avatar = await sharp({
      create: { width: 512, height: 512, channels: 3, background: '#ccc' },
    })
      .webp()
      .toBuffer();
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Тестовий аватар', uploadedBy: user.id },
      file: {
        data: avatar,
        mimetype: 'image/webp',
        name: `test-avatar-${user.id}.webp`,
        size: avatar.length,
      },
      depth: 0,
    });
    const fanMedia = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Тестова робота', uploadedBy: user.id },
      file: {
        data: avatar,
        mimetype: 'image/webp',
        name: `fan-upload-${user.id}.webp`,
        size: avatar.length,
      },
      depth: 0,
    });
    refs.push({ collection: 'media', id: fanMedia.id });
    const imageUpload = await payload.create({
      collection: 'fanUploads',
      overrideAccess: true,
      data: {
        author: user.id,
        kind: 'image',
        source: 'upload',
        language: 'uk',
        caption: 'Тестова світлина',
        status: 'approved',
        media: fanMedia.id,
      },
      depth: 0,
    });
    refs.push({ collection: 'fanUploads', id: imageUpload.id });
    const deletedAt = new Date(Date.now() - 31 * 86400000).toISOString();
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      context: { authInternal: true },
      data: {
        deletedAt,
        avatar: media.id,
        bio: 'Особистий текст',
        birthYear: 2000,
        birthDate: '2000-02-29',
        instagram: `photo_${user.id}`,
        telegramHandle: `chat_${user.id}`,
        gender: 'male',
        privacy: {
          showInstagram: true,
          showTelegramHandle: true,
          showGender: true,
          showBirthDate: true,
        },
        city: 'Тестове місто',
        telegramId: `test_${user.id}`,
      },
      depth: 0,
    });
    await anonymizeAccount(payload, { userId: user.id, deletedAt });
    const [anonymized, reassigned, retained] = await Promise.all([
      payload.findByID({ collection: 'users', id: user.id, overrideAccess: true, depth: 0 }),
      payload.findByID({ collection: 'fanUploads', id: upload.id, overrideAccess: true, depth: 0 }),
      payload.findByID({ collection: 'payments', id: payment.id, overrideAccess: true, depth: 0 }),
    ]);
    expect(anonymized).toMatchObject({
      email: `deleted-${user.id}@users.invalid`,
      bio: null,
      birthYear: null,
      birthDate: null,
      instagram: null,
      telegramHandle: null,
      gender: null,
      privacy: {
        showInstagram: false,
        showTelegramHandle: false,
        showGender: false,
        showBirthDate: false,
      },
      telegramId: null,
      avatar: null,
      city: null,
    });
    expect(anonymized.anonymizedAt).toBeTruthy();
    expect(reassigned.author).not.toBe(user.id);
    expect(retained.user).toBe(user.id);
    const preserved = await payload.findByID({
      collection: 'media',
      id: fanMedia.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(preserved.uploadedBy).toBe(reassigned.author);
    expect(
      (
        await payload.findByID({
          collection: 'fanUploads',
          id: imageUpload.id,
          overrideAccess: true,
          depth: 0,
        })
      ).media,
    ).toBe(fanMedia.id);
    await expect(
      payload.findByID({ collection: 'media', id: media.id, overrideAccess: true, depth: 0 }),
    ).rejects.toBeDefined();
    await expect(
      payload.login({ collection: 'users', data: { email: user.email, password } }),
    ).rejects.toBeDefined();
    await anonymizeAccount(payload, { userId: user.id, deletedAt });
  }, 60_000);

  it('does not anonymize reactivated accounts or a newer deletion request', async () => {
    const user = await createFan();
    const old = new Date(Date.now() - 31 * 86400000).toISOString();
    await anonymizeAccount(payload, { userId: user.id, deletedAt: old });
    let current = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(current.anonymizedAt ?? null).toBeNull();
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      context: { authInternal: true },
      data: { deletedAt: new Date().toISOString() },
      depth: 0,
    });
    await anonymizeAccount(payload, { userId: user.id, deletedAt: old });
    current = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(current.email).toBe(user.email);
  }, 30_000);

  it('builds a private JSON and media ZIP and queues automatic artifact expiry', async () => {
    const user: User = await createFan();
    const avatar = await sharp({
      create: { width: 128, height: 128, channels: 3, background: '#ccc' },
    })
      .webp()
      .toBuffer();
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Тестовий аватар', uploadedBy: user.id },
      file: {
        data: avatar,
        mimetype: 'image/webp',
        name: `export-avatar-${user.id}.webp`,
        size: avatar.length,
      },
      depth: 0,
    });
    refs.push({ collection: 'media', id: media.id });
    const personal = {
      birthYear: 2000,
      birthDate: '2000-02-29',
      gender: 'female',
      instagram: `photo_${user.id}`,
      telegramHandle: `chat_${user.id}`,
    } as const;
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      data: { avatar: media.id, ...personal },
      depth: 0,
    });
    const fanOriginal = await sharp({
      create: { width: 64, height: 96, channels: 3, background: '#557755' },
    })
      .webp()
      .toBuffer();
    const fanUploads = [];
    for (const state of ['ready', 'deleted', 'queued'] as const) {
      const upload = await payload.create({
        collection: 'fanUploads',
        overrideAccess: true,
        depth: 0,
        data: {
          author: user.id,
          kind: 'image',
          source: 'upload',
          caption: 'Тестова робота',
          language: 'uk',
          status: 'pending',
          processingStatus: state === 'queued' ? 'queued' : 'ready',
          originalKey: `fans/quarantine/${randomUUID()}`,
          ...(state === 'deleted' ? { deletedAt: new Date().toISOString() } : {}),
        },
      });
      refs.push({ collection: 'fanUploads', id: upload.id });
      const key =
        state === 'queued'
          ? `fans/quarantine/${user.id}/${upload.id}`
          : `fans/processed/${upload.id}/${randomUUID()}/original.webp`;
      const bytes =
        state === 'queued'
          ? await sharp(fanOriginal)
              .withExifMerge({ IFD0: { Make: 'synthetic-raw-exif-camera' } })
              .jpeg()
              .toBuffer()
          : fanOriginal;
      await getStorage().send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET_PRIVATE,
          Key: key,
          Body: bytes,
          ContentType: state === 'queued' ? 'image/jpeg' : 'image/webp',
        }),
      );
      privateObjects.push(key);
      await payload.update({
        collection: 'fanUploads',
        id: upload.id,
        overrideAccess: true,
        depth: 0,
        data: { originalKey: key },
      });
      fanUploads.push({ id: upload.id, state });
    }
    await buildAccountExport(payload, { userId: user.id });
    const listed = await getStorage().send(
      new ListObjectsV2Command({ Bucket: env.S3_BUCKET_PRIVATE, Prefix: `exports/${user.id}/` }),
    );
    const key = listed.Contents?.[0]?.Key;
    expect(key).toBeTruthy();
    if (!key) throw new Error('Expected private archive');
    privateObjects.push(key);
    const archived = await getStorage().send(
      new GetObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: key }),
    );
    const data = Buffer.from((await archived.Body?.transformToByteArray()) ?? []);
    expect(data.readUInt32LE(0)).toBe(0x04034b50);
    // The first entry is the uncompressed profile, followed by its ZIP data descriptor.
    const start = 30 + data.readUInt16LE(26) + data.readUInt16LE(28);
    const end = data.indexOf(Buffer.from('504b0708', 'hex'), start);
    expect(data.toString('utf8', 30, start)).toBe('account.json');
    expect(end).toBeGreaterThan(start);
    const snapshot: unknown = JSON.parse(data.toString('utf8', start, end));
    expect(snapshot).toMatchObject({ profile: personal });
    expect(data.includes(Buffer.from(user.email))).toBe(true);
    expect(data.includes(Buffer.from('"hash"'))).toBe(false);
    expect(data.includes(Buffer.from(`media/${media.id}.webp`))).toBe(true);
    for (const upload of fanUploads)
      expect(data.includes(Buffer.from(`fan-uploads/${upload.id}.webp`))).toBe(
        upload.state === 'ready',
      );
    expect(data.includes(fanOriginal)).toBe(true);
    expect(data.includes(Buffer.from('synthetic-raw-exif-camera'))).toBe(false);
    const cleanup = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      sort: '-id',
      where: { taskSlug: { equals: 'account-export-cleanup' } },
    });
    expect(
      cleanup.docs.some(
        (job) =>
          job.input && typeof job.input === 'object' && Reflect.get(job.input, 'key') === key,
      ),
    ).toBe(true);
  }, 60_000);
});
