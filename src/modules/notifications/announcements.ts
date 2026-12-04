import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { safetyIds } from '@/modules/account/safety-policy';
import { authorizeRole } from '@/modules/auth/guards';
import { notificationChannels } from '@/modules/schema/community-constants';

import type { Announcement, User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

const text = z.string().trim().min(1).max(4000);
export const announcementInputSchema = z
  .object({
    ru: z.object({ title: text.max(200), body: text }).strict(),
    uk: z
      .object({
        title: text.max(200).refine((value) => !/[ыэъё]/iu.test(value)),
        body: text.refine((value) => !/[ыэъё]/iu.test(value)),
      })
      .strict(),
    startsAt: z.iso.datetime(),
    audience: z.enum(['all', 'vip', 'thread', 'city']),
    city: z.string().trim().max(100).optional(),
    thread: z.number().int().positive().optional(),
    channels: z
      .array(z.enum(notificationChannels))
      .min(1)
      .max(3)
      .refine((values) => new Set(values).size === values.length),
  })
  .strict()
  .refine((value) => value.audience !== 'city' || Boolean(value.city))
  .refine((value) => value.audience !== 'thread' || Boolean(value.thread));

function richText(value: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: value.split('\n').map((line) => ({
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          {
            type: 'text',
            version: 1,
            text: line,
            format: 0,
            style: '',
            detail: 0,
            mode: 'normal',
          },
        ],
      })),
    },
  } as Announcement['body'];
}
function plainText(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const textValue: unknown = Reflect.get(value, 'text');
  if (typeof textValue === 'string') return textValue;
  const root: unknown = Reflect.get(value, 'root');
  if (root) return plainText(root);
  const children: unknown = Reflect.get(value, 'children');
  return Array.isArray(children)
    ? children.map(plainText).join(Reflect.get(value, 'type') === 'root' ? '\n' : '')
    : '';
}
export function previewAnnouncement(input: unknown) {
  const data = announcementInputSchema.parse(input);
  return { ok: true, ru: data.ru, uk: data.uk };
}
export async function scheduleAnnouncement(payload: Payload, user: User, input: unknown) {
  authorizeRole(user, ['admin', 'artist']);
  const data = announcementInputSchema.parse(input);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Announcement transaction unavailable');
  const req = await createLocalReq({ user, req: { transactionID } }, payload);
  try {
    const announcement = await payload.create({
      collection: 'announcements',
      req,
      overrideAccess: false,
      locale: 'ru',
      depth: 0,
      draft: true,
      data: {
        title: data.ru.title,
        body: richText(data.ru.body),
        startsAt: data.startsAt,
        audience: data.audience,
        city: data.audience === 'city' ? data.city : null,
        thread: data.audience === 'thread' ? data.thread : null,
        channels: data.channels,
        _status: 'draft',
      },
    });
    await payload.update({
      collection: 'announcements',
      id: announcement.id,
      req,
      overrideAccess: false,
      locale: 'uk',
      depth: 0,
      data: { title: data.uk.title, body: richText(data.uk.body), _status: 'published' },
    });
    await payload.db.commitTransaction(transactionID);
    return { ok: true, id: announcement.id };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

export async function queueDueAnnouncements(payload: Payload) {
  const due = await payload.find({
    collection: 'announcements',
    overrideAccess: true,
    depth: 0,
    limit: 20,
    sort: 'id',
    where: {
      _status: { equals: 'published' },
      startsAt: { less_than_equal: new Date().toISOString() },
      deliveryCompletedAt: { exists: false },
      and: [
        {
          or: [
            { endsAt: { exists: false } },
            { endsAt: { greater_than: new Date().toISOString() } },
          ],
        },
        {
          or: [
            { publishedAt: { exists: false } },
            { publishedAt: { less_than_equal: new Date().toISOString() } },
          ],
        },
      ],
    },
  });
  for (const candidate of due.docs) await queueAnnouncementBatch(payload, candidate.id);
}
export async function queueAnnouncementBatch(payload: Payload, id: number) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Announcement transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Announcement transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(sql`SELECT id FROM announcements WHERE id=${id} FOR UPDATE`);
    const req = await createLocalReq({ req: { transactionID } }, payload);
    // Payload mutates req.locale; separate requests preserve each language inside the transaction.
    const ru = await payload.findByID({
      collection: 'announcements',
      id,
      req: { ...req, locale: 'ru' },
      overrideAccess: true,
      locale: 'ru',
      fallbackLocale: false,
      depth: 0,
    });
    const uk = await payload.findByID({
      collection: 'announcements',
      id,
      req: { ...req, locale: 'uk' },
      overrideAccess: true,
      locale: 'uk',
      fallbackLocale: false,
      depth: 0,
    });
    if (
      !ru ||
      !uk ||
      ru.deliveryCompletedAt ||
      ru._status !== 'published' ||
      Date.parse(ru.startsAt) > Date.now() ||
      (ru.publishedAt && Date.parse(ru.publishedAt) > Date.now()) ||
      (ru.endsAt && Date.parse(ru.endsAt) <= Date.now())
    ) {
      await payload.db.commitTransaction(transactionID);
      return;
    }
    const ruBody = plainText(ru.body);
    const ukBody = plainText(uk.body);
    if (!ru.title || !uk.title || !ruBody || !ukBody) {
      await payload.db.commitTransaction(transactionID);
      return;
    }
    const threadId = typeof ru.thread === 'object' ? ru.thread?.id : ru.thread;
    if ((ru.audience === 'thread' && !threadId) || (ru.audience === 'city' && !ru.city)) {
      await payload.db.commitTransaction(transactionID);
      return;
    }
    const rows = await db.execute(sql`SELECT u.id FROM users u
      LEFT JOIN LATERAL (SELECT max(p.level) AS level FROM subscriptions s JOIN plans p ON p.id=s.plan_id
        WHERE s.user_id=u.id AND p.is_active=true AND s.current_period_start<=now()
        AND ((s.status IN ('active','canceled') AND s.current_period_end>now()) OR (s.status='pastDue' AND s.grace_ends_at>now()))) vip ON true
      WHERE u.id>${ru.lastRecipientId ?? 0}
      AND u.banned_at IS NULL AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
      AND (coalesce(vip.level,0)>=${ru.minLevel ?? 0} OR EXISTS(SELECT 1 FROM users_roles r WHERE r.parent_id=u.id AND r.value IN ('admin','artist','moderator')))
      ${ru.audience === 'city' ? sql`AND u.city=${ru.city}` : sql``}
      ${ru.audience === 'thread' ? sql`AND EXISTS(SELECT 1 FROM thread_subscriptions ts WHERE ts.user_id=u.id AND ts.thread_id=${threadId})` : sql``}
      ${ru.audience === 'vip' ? sql`AND coalesce(vip.level,0)>0` : sql``}
      ${ru.audience === 'staff' ? sql`AND EXISTS(SELECT 1 FROM users_roles r WHERE r.parent_id=u.id AND r.value IN ('admin','artist','moderator'))` : sql``}
      ORDER BY u.id LIMIT 101`);
    const recipients = z.array(z.object({ id: z.coerce.number() })).parse(rows.rows);
    const batch = recipients.slice(0, 100);
    if (batch.length) {
      const existing = await payload.find({
        collection: 'notifications',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 100,
        where: {
          dedupeKey: { in: batch.map((recipient) => `announcement:${id}:${recipient.id}`) },
        },
        select: { dedupeKey: true },
      });
      const seen = new Set(existing.docs.map((notice) => notice.dedupeKey));
      const followers =
        ru.audience === 'thread'
          ? (
              await payload.find({
                collection: 'users',
                req,
                overrideAccess: true,
                depth: 0,
                limit: 100,
                where: { id: { in: batch.map((recipient) => recipient.id) } },
              })
            ).docs
          : [];
      for (const recipient of batch) {
        const dedupeKey = `announcement:${id}:${recipient.id}`;
        if (seen.has(dedupeKey)) continue;
        if (ru.audience === 'thread') {
          const user = followers.find((follower) => follower.id === recipient.id);
          if (!user || !threadId || safetyIds(user.mutedThreads).includes(threadId)) continue;
          const viewerReq = await createLocalReq({ user, req: { transactionID } }, payload);
          const visibleThread = await payload.find({
            collection: 'threads',
            req: viewerReq,
            overrideAccess: false,
            depth: 0,
            limit: 1,
            select: { title: true },
            where: { id: { equals: threadId }, deletedAt: { exists: false } },
          });
          if (!visibleThread.totalDocs) continue;
        }
        await payload.create({
          collection: 'notifications',
          req,
          overrideAccess: true,
          depth: 0,
          data: {
            user: recipient.id,
            type: 'announcement',
            groupKey: `announcement:${id}`,
            dedupeKey,
            payload: {
              localized: {
                ru: { title: ru.title, body: ruBody },
                uk: { title: uk.title, body: ukBody },
              },
              channels: ru.channels,
              source: { collection: 'announcements', id },
              announcementAudience: ru.audience,
              announcementCity: ru.city,
              ...(threadId ? { threadId } : {}),
            },
          },
        });
      }
    }
    await payload.update({
      collection: 'announcements',
      id,
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        lastRecipientId: batch.at(-1)?.id ?? ru.lastRecipientId ?? 0,
        ...(recipients.length <= 100 ? { deliveryCompletedAt: new Date().toISOString() } : {}),
      },
    });
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
