import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { AuthError } from '@/modules/auth/errors';

import { notifySafety, safetyCopy } from './notifications';
import { assertAppealReviewer, assertModerator, relationId } from './policy';

import type { appealSchema, reviewAppealSchema } from './schemas';
import type { ForumWriteContext } from '@/modules/forum/transaction';
import type { z } from 'zod';

export async function submitAppeal(context: ForumWriteContext, data: z.infer<typeof appealSchema>) {
  const { payload, req, user, db } = context;
  const action = await payload.findByID({
    collection: 'moderationActions',
    id: data.action,
    req,
    overrideAccess: true,
    depth: 0,
  });
  if (!action.targetUser || relationId(action.targetUser) !== user.id)
    throw new AuthError('forbidden', 403);
  req.context.safetyMutation = true;
  await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`appeal:${action.id}`}))`);
  const previous = await payload.find({
    collection: 'appeals',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { action: { equals: action.id } },
  });
  if (previous.docs[0]) return { ok: true as const, id: previous.docs[0].id };
  const appeal = await payload.create({
    collection: 'appeals',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      user: user.id,
      action: action.id,
      message: data.message,
      locale: data.locale,
      status: 'pending',
    },
  });
  return { ok: true as const, id: appeal.id };
}
export async function reviewAppeal(
  context: ForumWriteContext,
  data: z.infer<typeof reviewAppealSchema>,
) {
  const { payload, req, user, db } = context;
  assertModerator(user);
  req.context.safetyMutation = true;
  req.context.forumModeration = true;
  req.context.fanMutation = true;
  await db.execute(sql`SELECT id FROM appeals WHERE id=${data.id} FOR UPDATE`);
  const appeal = await payload.findByID({
    collection: 'appeals',
    id: data.id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (appeal.status !== 'pending') return { ok: true as const };
  const action = await payload.findByID({
    collection: 'moderationActions',
    id: relationId(appeal.action),
    req,
    overrideAccess: true,
    depth: 0,
  });
  assertAppealReviewer(relationId(action.moderator), user);
  if (data.decision === 'approved') {
    if (!action.targetUser) throw new AuthError('validation', 400);
    const targetUserId = relationId(action.targetUser);
    await db.execute(sql`SELECT id FROM users WHERE id=${targetUserId} FOR UPDATE`);
    if (
      action.targetId &&
      ['threads', 'posts_forum', 'fanUploads', 'fanQuestions', 'chatMessages'].includes(
        action.targetCollection ?? '',
      )
    ) {
      const table =
        action.targetCollection === 'chatMessages'
          ? 'chat_messages'
          : action.targetCollection === 'fanQuestions'
            ? 'fan_questions'
            : action.targetCollection === 'fanUploads'
              ? 'fan_uploads'
              : action.targetCollection === 'threads'
                ? 'threads'
                : 'posts_forum';
      await db.execute(
        sql`SELECT id FROM ${sql.identifier(table)} WHERE id=${action.targetId} FOR UPDATE`,
      );
    }
    const targetUser = await payload.findByID({
      collection: 'users',
      id: relationId(action.targetUser),
      req,
      overrideAccess: true,
      depth: 0,
    });
    assertModerator(user, targetUser);
    if (
      !action.previousState ||
      typeof action.previousState !== 'object' ||
      Array.isArray(action.previousState)
    )
      throw new AuthError('validation', 400);
    const previous = action.previousState;
    const superseding = await payload.count({
      collection: 'moderationActions',
      req,
      overrideAccess: true,
      where: {
        targetUser: { equals: targetUser.id },
        action: {
          in:
            action.action === 'hide' || action.action === 'delete'
              ? ['hide', 'delete', 'approve', 'restore']
              : [action.action, 'restore'],
        },
        id: { greater_than: action.id },
        ...(['hide', 'delete'].includes(action.action)
          ? {
              targetCollection: { equals: action.targetCollection },
              targetId: { equals: action.targetId },
            }
          : {}),
      },
    });
    if (superseding.totalDocs > 0) throw new AuthError('validation', 409);
    if (['ban', 'shadowBan', 'mute'].includes(action.action)) {
      const field =
        action.action === 'ban'
          ? 'bannedAt'
          : action.action === 'shadowBan'
            ? 'shadowBannedAt'
            : 'mutedUntil';
      await payload.update({
        collection: 'users',
        id: targetUser.id,
        req,
        overrideAccess: false,
        depth: 0,
        data: {
          [field]: typeof previous[field] === 'string' ? previous[field] : null,
          ...(action.action === 'ban' ? { bannedReason: null } : {}),
        },
      });
    } else if (
      ['hide', 'delete'].includes(action.action) &&
      action.targetId &&
      (action.targetCollection === 'threads' ||
        action.targetCollection === 'chatMessages' ||
        action.targetCollection === 'fanQuestions' ||
        action.targetCollection === 'posts_forum' ||
        action.targetCollection === 'fanUploads')
    ) {
      const status = previous.status;
      if (status === 'visible' || status === 'pending' || status === 'approved')
        await payload.update({
          collection: action.targetCollection,
          id: action.targetId,
          req,
          overrideAccess: false,
          depth: 0,
          data: {
            status,
            deletedAt: typeof previous.deletedAt === 'string' ? previous.deletedAt : null,
            ...(action.targetCollection === 'fanUploads'
              ? {}
              : {
                  moderationApprovedAt:
                    typeof previous.moderationApprovedAt === 'string'
                      ? previous.moderationApprovedAt
                      : null,
                }),
          },
        });
    }
    if (action.action === 'revokeTrust')
      await payload.update({
        collection: 'users',
        id: targetUser.id,
        req,
        overrideAccess: false,
        data: {
          trustRevokedAt:
            typeof previous.trustRevokedAt === 'string' ? previous.trustRevokedAt : null,
        },
      });
    if (
      (action.action === 'hide' || action.action === 'delete') &&
      action.targetCollection === 'users'
    )
      await payload.update({
        collection: 'users',
        id: targetUser.id,
        req,
        overrideAccess: false,
        data: {
          privacy: { ...targetUser.privacy, publicProfile: previous.publicProfile === true },
        },
      });
    await payload.create({
      collection: 'moderationActions',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        moderator: user.id,
        targetUser: targetUser.id,
        targetCollection: action.targetCollection,
        targetId: action.targetId,
        action: 'restore',
        reason: data.reason,
        previousState: { appeal: appeal.id, originalAction: action.id },
      },
    });
  }
  const locale = appeal.locale ?? 'ru';
  const message = `${data.decision === 'approved' ? safetyCopy[locale].appealApproved : safetyCopy[locale].appealRejected} ${data.reason}`;
  await payload.update({
    collection: 'appeals',
    id: appeal.id,
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      status: data.decision,
      decidedBy: user.id,
      decidedAt: new Date().toISOString(),
      resolution: message,
    },
  });
  await notifySafety(
    payload,
    req,
    relationId(appeal.user),
    `safety:appeal:${appeal.id}`,
    message,
    locale,
  );
  return { ok: true as const };
}
