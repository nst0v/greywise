import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { auditAuth } from '@/modules/auth/audit';
import { renderAuthEmail } from '@/modules/auth/email';

import { signExportLink } from './export-token';
import { deletionDue } from './policies';
import { writeZip } from './zip';

import type { ZipEntry } from './zip';
import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { CollectionSlug, Payload, PayloadRequest, Where } from 'payload';

const userInput = z.object({ userId: z.number().int().positive() });
const deletionInput = userInput.extend({ deletedAt: z.iso.datetime() });
const exportKey = z.string().regex(/^exports\/\d+\/[a-f0-9-]+\.zip$/u);

export async function anonymizeAccount(payload: Payload, input: unknown, now = Date.now()) {
  const { userId, deletedAt } = deletionInput.parse(input);
  if (!deletionDue(deletedAt, now)) return;
  const transactionID = await payload.db.beginTransaction();
  if (transactionID === null) throw new Error('Transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(sql`SELECT id FROM users WHERE id=${userId} FOR UPDATE`);
    const req = await createLocalReq(
      {
        req: {
          transactionID,
          context: { authInternal: true, skipPasswordBreachCheck: true, subscriptionEvent: true },
        },
      },
      payload,
    );
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      depth: 0,
      req,
    });
    if (user.anonymizedAt || user.deletedAt !== deletedAt || !deletionDue(user.deletedAt, now)) {
      await payload.db.commitTransaction(transactionID);
      return;
    }
    await db.execute(sql`SELECT pg_advisory_xact_lock(73659218)`);
    const placeholders = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      req,
      where: { nickname: { equals: 'deleted_fan' } },
    });
    const placeholder =
      placeholders.docs[0] ??
      (await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        req,
        data: {
          nickname: 'deleted_fan',
          name: 'Deleted fan',
          email: 'deleted-fan@users.invalid',
          password: randomBytes(48).toString('base64url'),
          emailLoginEnabled: false,
          bannedAt: new Date(now).toISOString(),
          roles: ['fan'],
          locale: 'ru',
          timezone: 'UTC',
        },
        depth: 0,
      }));
    await db.execute(
      sql`UPDATE media SET uploaded_by_id=${placeholder.id} WHERE uploaded_by_id=${userId} AND id IN (SELECT media_id FROM fan_uploads WHERE author_id=${userId} UNION SELECT poster_id FROM fan_uploads WHERE author_id=${userId} UNION SELECT cover_id FROM posts WHERE author_id=${userId})`,
    );
    const avatarId = typeof user.avatar === 'number' ? user.avatar : (user.avatar?.id ?? 0);
    await db.execute(
      sql`UPDATE media SET uploaded_by_id=${placeholder.id} WHERE uploaded_by_id=${userId} AND id<>${avatarId} AND filename NOT LIKE ${`avatar-${userId}-%`}`,
    );
    await db.execute(
      sql`UPDATE fan_questions SET author_id=${placeholder.id}, request_id=gen_random_uuid()::text WHERE author_id=${userId}`,
    );
    await db.execute(sql`DELETE FROM fan_map_pins WHERE user_id=${userId}`);
    await db.execute(sql`WITH removed AS (DELETE FROM question_likes WHERE user_id=${userId} RETURNING question_id)
      UPDATE fan_questions SET likes_count=greatest(0, likes_count-1) WHERE id IN (SELECT question_id FROM removed)`);
    for (const table of ['threads', 'posts_forum', 'fan_uploads', 'posts', 'chat_messages']) {
      await db.execute(
        sql`UPDATE ${sql.identifier(table)} SET author_id=${placeholder.id} WHERE author_id=${userId}`,
      );
    }
    await payload.delete({
      collection: 'shopInterests',
      overrideAccess: true,
      req,
      where: shopInterestOwnership(user),
    });
    await payload.delete({
      collection: 'notificationDeliveries',
      overrideAccess: true,
      req,
      where: { 'notification.user': { equals: userId } },
    });
    for (const collection of [
      'socialAccounts',
      'telegramLinks',
      'notificationPrefs',
      'notifications',
      'favorites',
      'threadSubscriptions',
      'userBadges',
      'xpEvents',
      'badgeEvents',
      'reactions',
      'contestVotes',
      'pollVotes',
      'questionBookmarks',
      'questionFollows',
      'eventAttendance',
      'carts',
    ] as const) {
      await deleteOwned(payload, req, collection, userId);
    }
    await payload.delete({
      collection: 'media',
      overrideAccess: true,
      req,
      where: { uploadedBy: { equals: userId } },
    });
    await payload.update({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      req,
      data: {
        nickname: `deleted_${userId}`,
        name: null,
        email: `deleted-${userId}@users.invalid`,
        emailLoginEnabled: false,
        password: randomBytes(48).toString('base64url'),
        _verified: false,
        telegramId: null,
        telegramUsername: null,
        vkId: null,
        totpEnabled: false,
        totpSecret: null,
        totpLastCounter: null,
        totpRecoveryHashes: null,
        avatar: null,
        bio: null,
        birthYear: null,
        birthDate: null,
        instagram: null,
        telegramHandle: null,
        gender: null,
        city: null,
        countryCode: null,
        timezone: 'UTC',
        locale: 'ru',
        currency: null,
        interests: [],
        pinnedBadges: [],
        blockedUsers: [],
        mutedThreads: [],
        trustRevokedAt: null,
        roles: ['fan'],
        consentPdAt: null,
        consentRulesAt: null,
        consentPdVersion: null,
        consentRulesVersion: null,
        adultConfirmedAt: null,
        ageConfirmedAt: null,
        ageConfirmedMinimum: null,
        onboardingCompletedAt: null,
        lastSeenAt: null,
        bannedReason: null,
        mutedUntil: null,
        shadowBannedAt: null,
        privacy: {
          publicProfile: false,
          showBadges: false,
          showUploads: false,
          showCity: false,
          showInstagram: false,
          showTelegramHandle: false,
          showBirthDate: false,
          showGender: false,
        },
        anonymizedAt: new Date(now).toISOString(),
      },
      depth: 0,
    });
    await db.execute(
      sql`UPDATE users SET xp=0,level=1,hash=NULL,salt=NULL,_verificationtoken=NULL,reset_password_token=NULL,reset_password_expiration=NULL,reset_password_requested_at=NULL,login_attempts=0,lock_until=NULL,session_version=coalesce(session_version,0)+1 WHERE id=${userId}`,
    );
    await db.execute(sql`DELETE FROM users_sessions WHERE _parent_id=${userId}`);
    await auditAuth(payload, userId, 'account.anonymized', {}, req);
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

async function deleteOwned(
  payload: Payload,
  req: PayloadRequest,
  collection: CollectionSlug,
  userId: number,
) {
  for (;;) {
    const found = await payload.find({
      collection,
      overrideAccess: true,
      req,
      depth: 0,
      limit: 100,
      where: { user: { equals: userId } },
    });
    if (!found.docs.length) return;
    for (const doc of found.docs)
      await payload.delete({ collection, id: doc.id, overrideAccess: true, req, depth: 0 });
  }
}

const ownCollections: [CollectionSlug, string][] = [
  ['socialAccounts', 'user'],
  ['threads', 'author'],
  ['posts_forum', 'author'],
  ['fanUploads', 'author'],
  ['fanQuestions', 'author'],
  ['chatMessages', 'author'],
  ['questionLikes', 'user'],
  ['questionFollows', 'user'],
  ['questionBookmarks', 'user'],
  ['pollVotes', 'user'],
  ['payments', 'user'],
  ['orders', 'user'],
  ['subscriptions', 'user'],
  ['courseEnrollments', 'user'],
  ['courseWaitlist', 'userId'],
  ['eventAttendance', 'user'],
  ['contestVotes', 'user'],
  ['favorites', 'user'],
  ['threadSubscriptions', 'user'],
  ['userBadges', 'user'],
  ['xpEvents', 'user'],
  ['badgeEvents', 'user'],
  ['notificationPrefs', 'user'],
  ['notificationDeliveries', 'user'],
  ['notifications', 'user'],
  ['telegramLinks', 'user'],
  ['appeals', 'user'],
  ['reports', 'reporter'],
  ['mentions', 'mentionedUser'],
  ['carts', 'user'],
  ['shopInterests', 'user'],
  ['giftSubscriptions', 'buyer'],
  ['authAuditLogs', 'user'],
];
export function shopInterestOwnership(
  user: Pick<User, 'id' | 'email' | '_verified' | 'telegramId'>,
): Where {
  return {
    or: [
      { user: { equals: user.id } },
      ...(user._verified && user.email ? [{ email: { equals: user.email } }] : []),
      ...(user.telegramId ? [{ telegramId: { equals: user.telegramId } }] : []),
    ],
  };
}
const secretFields = new Set([
  'totpSecret',
  'totpRecoveryHashes',
  'totpLastCounter',
  'hash',
  'salt',
  'password',
  'resetPasswordToken',
  'resetPasswordExpiration',
  'resetPasswordRequestedAt',
  '_verificationToken',
  'sessions',
  'tokenHash',
  'tokenExpiresAt',
]);
function exportUser(user: User) {
  return Object.fromEntries(Object.entries(user).filter(([field]) => !secretFields.has(field)));
}
async function snapshotAccount(payload: Payload, user: User) {
  const req = await createLocalReq({ user }, payload);
  const records: Record<string, unknown[]> = {
    fanMapPins: (
      await payload.db.drizzle.execute(
        sql`SELECT lat, lng, color, description, show_author AS "showAuthor" FROM fan_map_pins WHERE user_id=${user.id}`,
      )
    ).rows,
  };
  for (const [collection, field] of ownCollections) {
    const docs: unknown[] = [];
    for (let page = 1; ; page++) {
      const result = await payload.find({
        collection,
        overrideAccess: true,
        req,
        depth: 0,
        limit: 100,
        page,
        sort: 'id',
        where:
          collection === 'shopInterests'
            ? shopInterestOwnership(user)
            : { [field]: { equals: user.id } },
      });
      docs.push(
        ...result.docs.map((doc) =>
          Object.fromEntries(
            Object.entries(doc).filter(
              ([field]) =>
                !secretFields.has(field) && !(collection === 'payments' && field === 'payload'),
            ),
          ),
        ),
      );
      if (!result.hasNextPage) break;
    }
    records[collection] = docs;
  }
  return { exportedAt: new Date().toISOString(), profile: exportUser(user), records };
}

export async function buildAccountExport(payload: Payload, input: unknown) {
  const { userId } = userInput.parse(input);
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    overrideAccess: true,
    depth: 0,
  });
  if (user.anonymizedAt || !user.emailLoginEnabled || !user._verified) return;
  const directory = await mkdtemp(path.join(tmpdir(), 'greywiese-export-'));
  const file = path.join(directory, 'account.zip');
  const key = `exports/${user.id}/${randomUUID()}.zip`;
  try {
    const snapshot = await snapshotAccount(payload, user);
    const mediaIds = new Set<number>();
    const avatar = typeof user.avatar === 'number' ? user.avatar : user.avatar?.id;
    if (avatar) mediaIds.add(avatar);
    for (const upload of snapshot.records.fanUploads ?? []) {
      const parsed = z
        .object({ media: z.number().nullish(), poster: z.number().nullish() })
        .safeParse(upload);
      if (parsed.success)
        for (const id of [parsed.data.media, parsed.data.poster]) if (id) mediaIds.add(id);
    }
    for (let page = 1; ; page++) {
      const owned = await payload.find({
        collection: 'media',
        overrideAccess: true,
        depth: 0,
        limit: 100,
        page,
        select: { filename: true },
        where: { uploadedBy: { equals: userId } },
      });
      for (const item of owned.docs) mediaIds.add(item.id);
      if (!owned.hasNextPage) break;
    }
    async function* entries(): AsyncGenerator<ZipEntry> {
      yield { name: 'account.json', data: [Buffer.from(JSON.stringify(snapshot, null, 2))] };
      const ids = [...mediaIds];
      for (let offset = 0; offset < ids.length; offset += 100) {
        const media = await payload.find({
          collection: 'media',
          overrideAccess: true,
          depth: 0,
          limit: 100,
          where: { id: { in: ids.slice(offset, offset + 100) } },
        });
        for (const item of media.docs) {
          const objectKey = item._objectKey ?? item.filename;
          if (!objectKey) throw new Error('Media key unavailable');
          const object = await getStorage().send(
            new GetObjectCommand({ Bucket: env.S3_BUCKET_MEDIA, Key: objectKey }),
            { requestTimeout: 120_000 },
          );
          if (!object.Body) throw new Error('Media body unavailable');
          const extension =
            item.mimeType === 'image/webp'
              ? 'webp'
              : item.mimeType === 'image/png'
                ? 'png'
                : item.mimeType === 'image/jpeg'
                  ? 'jpg'
                  : item.mimeType === 'video/webm'
                    ? 'webm'
                    : 'mp4';
          yield {
            name: `media/${item.id}.${extension}`,
            data: object.Body as AsyncIterable<Uint8Array>,
          };
        }
      }
      for (const upload of snapshot.records.fanUploads ?? []) {
        const parsed = z
          .object({
            id: z.number().int().positive(),
            kind: z.enum(['image', 'video']),
            processingStatus: z.literal('ready'),
            deletedAt: z.string().nullish(),
            originalKey: z.string(),
          })
          .safeParse(upload);
        if (
          !parsed.success ||
          parsed.data.deletedAt ||
          !parsed.data.originalKey.startsWith(`fans/processed/${parsed.data.id}/`)
        )
          continue;
        const object = await getStorage().send(
          new GetObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: parsed.data.originalKey }),
          { requestTimeout: 120_000 },
        );
        if (!object.Body) throw new Error('Fan media body unavailable');
        yield {
          name: `fan-uploads/${parsed.data.id}.${parsed.data.kind === 'image' ? 'webp' : 'mp4'}`,
          data: object.Body as AsyncIterable<Uint8Array>,
        };
      }
    }
    const size = await writeZip(file, entries());
    await getStorage().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET_PRIVATE,
        Key: key,
        Body: createReadStream(file),
        ContentLength: size,
        ContentType: 'application/zip',
      }),
      { requestTimeout: 120_000 },
    );
    const token = signExportLink(key, user.id, env.PAYLOAD_SECRET);
    const url = new URL('/api/account/export-download', env.NEXT_PUBLIC_SITE_URL);
    url.searchParams.set('token', token);
    const email = await renderAuthEmail(user.locale, 'export', url.toString());
    await payload.sendEmail({ to: user.email, ...email });
    await payload.jobs.queue({
      task: 'account-export-cleanup',
      input: { key },
      waitUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      overrideAccess: true,
    });
    await auditAuth(payload, user.id, 'account.export_ready');
  } catch (error) {
    await getStorage()
      .send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: key }))
      .catch(() => undefined);
    throw error;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function deleteAccountExport(input: unknown) {
  const { key } = z.object({ key: exportKey }).parse(input);
  await getStorage().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: key }));
}
