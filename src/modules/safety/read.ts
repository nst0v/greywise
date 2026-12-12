import 'server-only';

import { z } from 'zod';

import { requireRole, requireUser } from '@/modules/auth/guards';
import { fanMediaUrl } from '@/modules/fan-uploads/token';
import { forumImageUrl } from '@/modules/forum/image-token';
import { forumBodyText } from '@/modules/forum/markdown';

import { assertModerator, relationId } from './policy';
import { parseSafety, queueSchema, contextSchema } from './schemas';

import type { SafetyTarget } from './schemas';

export async function safetyQueue(headers: Headers, input: unknown) {
  const data = parseSafety(queueSchema, input);
  const { payload, req, user } = await requireRole(headers, ['admin', 'artist', 'moderator']);
  assertModerator(user);
  if (data.kind === 'appeals') {
    const appeals = await payload.find({
      collection: 'appeals',
      req,
      overrideAccess: false,
      depth: 0,
      page: data.page,
      limit: 25,
      sort: 'createdAt',
      where: { status: { equals: 'pending' } },
    });
    const actionIds = appeals.docs.map((a) => relationId(a.action));
    const actions = await payload.find({
      collection: 'moderationActions',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 25,
      where: { id: { in: actionIds } },
    });
    const originals = new Map(actions.docs.map((a) => [a.id, a]));
    return {
      docs: appeals.docs.map((a) => ({
        id: a.id,
        message: a.message,
        status: a.status,
        action: relationId(a.action),
        canReview:
          originals.get(relationId(a.action))?.moderator !== undefined &&
          relationId(originals.get(relationId(a.action))?.moderator ?? 0) !== user.id,
        originalReason: originals.get(relationId(a.action))?.reason,
        originalCollection: originals.get(relationId(a.action))?.targetCollection ?? undefined,
        originalTargetId: originals.get(relationId(a.action))?.targetId ?? undefined,
        createdAt: a.createdAt,
      })),
      hasNextPage: appeals.hasNextPage,
      page: data.page,
    };
  }
  if (data.kind === 'reports') {
    const reports = await payload.find({
      collection: 'reports',
      req,
      overrideAccess: false,
      depth: 0,
      page: data.page,
      limit: 25,
      sort: ['priorityRank', 'createdAt', 'id'],
      where: {
        status: { equals: data.status },
        ...(data.reason ? { reason: { equals: data.reason } } : {}),
      },
    });
    return {
      docs: reports.docs.map((r) => ({
        collection: r.targetCollection,
        id: r.targetId,
        reportId: r.id,
        summary: r.details ?? '',
        reason: r.reason,
        priority: r.priorityRank ?? 2,
        status: r.status,
        createdAt: r.createdAt,
      })),
      hasNextPage: reports.hasNextPage,
      page: data.page,
    };
  }
  const groups = await Promise.all(
    (['threads', 'posts_forum', 'fanUploads', 'chatMessages', 'fanQuestions'] as const).map(
      async (collection) => {
        const result = await payload.find({
          collection,
          req,
          overrideAccess: false,
          depth: 0,
          page: data.page,
          limit: 25,
          sort: ['moderationPriority', 'createdAt'],
          where: {
            status: { in: collection === 'fanUploads' ? ['pending'] : ['pending', 'hidden'] },
            deletedAt: { exists: false },
          },
        });
        return {
          docs: result.docs.map((record) => ({
            collection,
            id: record.id,
            summary:
              'markdown' in record
                ? (record.markdown ?? '')
                : 'caption' in record
                  ? (record.caption ?? '')
                  : 'text' in record
                    ? record.text
                    : 'body' in record && typeof record.body === 'string'
                      ? record.body
                      : '',
            reason: record.moderationReasons ?? [],
            priority: record.moderationPriority ?? 2,
            status: record.status,
            createdAt: record.createdAt,
          })),
          hasNextPage: result.hasNextPage,
        };
      },
    ),
  );
  return {
    docs: groups
      .flatMap((g) => g.docs)
      .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt)),
    hasNextPage: groups.some((g) => g.hasNextPage),
    page: data.page,
  };
}

export async function safetyContext(headers: Headers, input: unknown) {
  const data = parseSafety(contextSchema, input);
  const { payload, req, user } = await requireRole(headers, ['admin', 'artist', 'moderator']);
  req.context.safetyMutation = true;
  const target = await payload.findByID({
    collection: data.collection,
    id: data.id,
    req,
    overrideAccess: data.collection === 'users',
    depth: 0,
  });
  const author =
    data.collection === 'users' ? data.id : 'author' in target ? relationId(target.author) : 0;
  await payload.create({
    collection: 'privateDataViews',
    req,
    overrideAccess: false,
    data: { moderator: user.id, targetUser: author, purpose: 'moderation-context' },
  });
  const [member, posts, reports, actions] = await Promise.all([
    payload.findByID({
      collection: 'users',
      id: author,
      req,
      overrideAccess: true,
      depth: 0,
      select: {
        nickname: true,
        createdAt: true,
        mutedUntil: true,
        bannedAt: true,
        shadowBannedAt: true,
      },
    }),
    payload.find({
      collection: 'posts_forum',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 8,
      sort: '-createdAt',
      where: { author: { equals: author } },
    }),
    payload.find({
      collection: 'reports',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 10,
      sort: '-createdAt',
      where: { targetCollection: { equals: data.collection }, targetId: { equals: data.id } },
    }),
    payload.find({
      collection: 'moderationActions',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 10,
      sort: '-createdAt',
      where: { targetUser: { equals: author } },
    }),
  ]);
  const thread =
    data.collection === 'threads'
      ? data.id
      : 'thread' in target
        ? relationId(target.thread)
        : undefined;
  const surrounding = thread
    ? await payload.find({
        collection: 'posts_forum',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 8,
        sort: '-createdAt',
        where: {
          thread: { equals: thread },
          ...(data.collection === 'posts_forum'
            ? { createdAt: { less_than_equal: target.createdAt } }
            : {}),
        },
      })
    : null;
  const body =
    'markdown' in target
      ? (target.markdown ?? forumBodyText(target.body))
      : 'textBody' in target
        ? (target.textBody ?? target.caption ?? '')
        : 'bio' in target
          ? (target.bio ?? '')
          : 'text' in target
            ? target.text
            : 'body' in target && typeof target.body === 'string'
              ? target.body
              : '';
  return {
    target: {
      images:
        'images' in target
          ? (target.images ?? []).map((image) => forumImageUrl(relationId(image)))
          : data.collection === 'fanUploads' &&
              'processingStatus' in target &&
              target.processingStatus === 'ready'
            ? [fanMediaUrl(target.id, target.kind === 'video' ? 'poster' : '800')]
            : [],
      collection: data.collection,
      id: data.id,
      title: 'title' in target ? target.title : undefined,
      body,
      status: 'status' in target ? target.status : null,
      createdAt: target.createdAt,
    },
    user: {
      id: member.id,
      nickname: member.nickname,
      createdAt: member.createdAt,
      mutedUntil: member.mutedUntil,
      bannedAt: member.bannedAt,
      shadowBannedAt: member.shadowBannedAt,
    },
    history: posts.docs.map((p) => ({
      id: p.id,
      body: p.markdown ?? forumBodyText(p.body),
      status: p.status,
      createdAt: p.createdAt,
    })),
    surrounding:
      surrounding?.docs.map((p) => ({
        id: p.id,
        body: p.markdown ?? forumBodyText(p.body),
        createdAt: p.createdAt,
      })) ?? [],
    reports: reports.docs.map((r) => ({
      id: r.id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      createdAt: r.createdAt,
    })),
    actions: actions.docs.map((a) => ({
      id: a.id,
      action: a.action,
      reason: a.reason,
      createdAt: a.createdAt,
    })),
  };
}
export async function safetyTemplates(headers: Headers, locale: 'ru' | 'uk') {
  const { payload, req } = await requireRole(headers, ['admin', 'artist', 'moderator']);
  const result = await payload.find({
    collection: 'moderationTemplates',
    req,
    overrideAccess: false,
    locale,
    fallbackLocale: false,
    depth: 0,
    limit: 100,
    sort: 'title',
  });
  return { docs: result.docs.map((t) => ({ id: t.id, title: t.title, body: t.body })) };
}
export async function safetyMine(headers: Headers, input: unknown = {}) {
  const { page } = parseSafety(
    z.object({ page: z.coerce.number().int().min(1).max(10000).default(1) }).strict(),
    input,
  );
  const { payload, req, user } = await requireUser(headers);
  const [reports, appeals, actions] = await Promise.all([
    payload.find({
      collection: 'reports',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 25,
      page,
      sort: '-createdAt',
      where: { reporter: { equals: user.id } },
    }),
    payload.find({
      collection: 'appeals',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 25,
      page,
      sort: '-createdAt',
      where: { user: { equals: user.id } },
    }),
    payload.find({
      collection: 'moderationActions',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 25,
      page,
      sort: '-createdAt',
      where: { targetUser: { equals: user.id } },
    }),
  ]);
  return {
    page,
    hasNextPage: reports.hasNextPage || appeals.hasNextPage || actions.hasNextPage,
    reports: reports.docs.map((r) => ({
      id: r.id,
      status: r.status,
      resolution: r.resolution ?? null,
      reason: r.reason,
      createdAt: r.createdAt,
    })),
    appeals: appeals.docs.map((a) => ({
      id: a.id,
      action: relationId(a.action),
      status: a.status,
      resolution: a.resolution ?? null,
      createdAt: a.createdAt,
    })),
    actions: actions.docs.map((a) => ({
      id: a.id,
      action: a.action,
      reason: a.reason,
      createdAt: a.createdAt,
    })),
  };
}
export type SafetyQueue = Awaited<ReturnType<typeof safetyQueue>>;
export type SafetyContext = Awaited<ReturnType<typeof safetyContext>>;
export type ReportTarget = { collection: SafetyTarget; id: number };
