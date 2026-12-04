import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { AuthError } from '@/modules/auth/errors';

import { notifySafety, safetyCopy } from './notifications';
import { actionRecord, assertModerator, relationId } from './policy';

import type { resolveSchema, SafetyTarget } from './schemas';
import type { ForumWriteContext } from '@/modules/forum/transaction';
import type { z } from 'zod';

export async function resolveSafety(
  context: ForumWriteContext,
  data: z.infer<typeof resolveSchema>,
) {
  const { payload, req, user, db } = context;
  assertModerator(user);
  req.context.safetyMutation = true;
  req.context.forumModeration = true;
  req.context.fanMutation = true;
  const now = new Date().toISOString();
  const ordered = [...data.targets].sort(
    (a, b) => a.collection.localeCompare(b.collection) || a.id - b.id,
  );
  if (new Set(ordered.map((t) => `${t.collection}:${t.id}`)).size !== ordered.length)
    throw new AuthError('validation', 400);
  for (const target of ordered) {
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`safety:${target.collection}:${target.id}`}))`,
    );
    const record = await payload.findByID({
      collection: target.collection,
      id: target.id,
      req,
      overrideAccess: target.collection === 'users',
      depth: 0,
    });
    const owner =
      target.collection === 'users'
        ? target.id
        : 'author' in record
          ? relationId(record.author)
          : undefined;
    if (owner === undefined) throw new AuthError('validation', 400);
    await db.execute(sql`SELECT id FROM users WHERE id=${owner} FOR UPDATE`);
    const member = await payload.findByID({
      collection: 'users',
      id: owner,
      req,
      overrideAccess: true,
      depth: 0,
    });
    assertModerator(user, member);
    const previousState = {
      appliedAt: now,
      publicProfile: member.privacy?.publicProfile ?? false,
      status: 'status' in record ? record.status : null,
      deletedAt: 'deletedAt' in record ? (record.deletedAt ?? null) : null,
      bannedAt: member.bannedAt ?? null,
      bannedReason: member.bannedReason ?? null,
      shadowBannedAt: member.shadowBannedAt ?? null,
      mutedUntil: member.mutedUntil ?? null,
      trustRevokedAt: member.trustRevokedAt ?? null,
      moderationApprovedAt: 'moderationApprovedAt' in record ? record.moderationApprovedAt : null,
    };
    if (['approve', 'hide', 'delete'].includes(data.action)) {
      if (target.collection === 'users') {
        if (data.action === 'approve') throw new AuthError('validation', 400);
        await payload.update({
          collection: 'users',
          id: owner,
          req,
          overrideAccess: false,
          data: { privacy: { ...member.privacy, publicProfile: false } },
        });
      } else {
        const status =
          target.collection === 'fanUploads'
            ? data.action === 'approve'
              ? 'approved'
              : 'rejected'
            : data.action === 'approve'
              ? 'visible'
              : 'hidden';
        await payload.update({
          collection: target.collection,
          id: target.id,
          req,
          overrideAccess: false,
          depth: 0,
          data: {
            status,
            ...(target.collection === 'fanUploads'
              ? {}
              : { moderationApprovedAt: data.action === 'approve' ? now : null }),
            ...(data.action === 'delete' ? { deletedAt: now } : {}),
          },
        });
      }
    }
    if (target.collection === 'posts_forum' && ['hide', 'delete'].includes(data.action))
      await db.execute(sql`UPDATE posts_forum SET quote=NULL WHERE quoted_post_id=${target.id}`);
    if (data.action === 'revokeTrust')
      await payload.update({
        collection: 'users',
        id: owner,
        req,
        overrideAccess: false,
        data: { trustRevokedAt: now },
      });
    const minutes = data.action === 'mute24h' ? 1440 : data.action === 'mute7d' ? 10080 : undefined;
    if (minutes || data.action === 'ban' || data.action === 'shadowBan') {
      await db.execute(sql`SELECT id FROM users WHERE id=${owner} FOR UPDATE`);
      await payload.update({
        collection: 'users',
        id: owner,
        req,
        overrideAccess: false,
        depth: 0,
        data: minutes
          ? { mutedUntil: new Date(Date.now() + minutes * 60000).toISOString() }
          : data.action === 'ban'
            ? { bannedAt: now, bannedReason: data.reason }
            : { shadowBannedAt: now },
      });
    }
    if (data.action === 'ban') {
      await db.execute(
        sql`UPDATE users SET session_version=coalesce(session_version,0)+1 WHERE id=${owner}`,
      );
      await db.execute(sql`DELETE FROM users_sessions WHERE _parent_id=${owner}`);
    }
    const audit = await payload.create({
      collection: 'moderationActions',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        moderator: user.id,
        targetUser: owner,
        targetCollection: target.collection,
        targetId: target.id,
        action: actionRecord(data.action),
        reason: data.reason,
        durationMinutes: minutes,
        previousState,
      },
    });
    if (data.action !== 'dismiss') {
      const locale = member.locale;
      let reason = data.reason;
      if (data.template) {
        const template = await payload.findByID({
          collection: 'moderationTemplates',
          id: data.template,
          req,
          overrideAccess: false,
          depth: 0,
          locale,
          fallbackLocale: false,
        });
        if (template.body) reason = template.body;
      }
      await notifySafety(
        payload,
        req,
        owner,
        `safety:action:${audit.id}`,
        `${safetyCopy[locale].action}${reason}`,
        locale,
      );
    }
    await resolveReports(context, target, data, audit.id);
  }
  return { ok: true as const, count: ordered.length };
}
async function resolveReports(
  context: ForumWriteContext,
  target: { collection: SafetyTarget; id: number },
  data: z.infer<typeof resolveSchema>,
  actionId: number,
) {
  const { payload, req, user } = context;
  const now = new Date().toISOString();
  for (;;) {
    const reports = await payload.find({
      collection: 'reports',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 100,
      where: {
        targetCollection: { equals: target.collection },
        targetId: { equals: target.id },
        status: { in: ['pending', 'reviewing'] },
      },
    });
    if (!reports.docs.length) break;
    for (const report of reports.docs) {
      const locale = report.locale;
      let message: string =
        data.action === 'dismiss'
          ? safetyCopy[locale].reportDismissed
          : safetyCopy[locale].reportResolved;
      if (data.template) {
        const template = await payload.findByID({
          collection: 'moderationTemplates',
          id: data.template,
          req,
          overrideAccess: false,
          depth: 0,
          locale,
          fallbackLocale: false,
        });
        if (template.body) message = template.body;
      }
      await payload.update({
        collection: 'reports',
        id: report.id,
        req,
        overrideAccess: false,
        depth: 0,
        data: {
          status: data.action === 'dismiss' ? 'dismissed' : 'resolved',
          handledBy: user.id,
          handledAt: now,
          resolution: message,
        },
      });
      await notifySafety(
        payload,
        req,
        relationId(report.reporter),
        `safety:report:${report.id}:${actionId}`,
        message,
        locale,
      );
    }
  }
}
