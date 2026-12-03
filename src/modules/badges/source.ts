import 'server-only';

import { z } from 'zod';

import { canonicalContestStatus } from '@/modules/fan-creations/contest-policy';

import type { BadgeEventType, BadgeFact } from './schemas';
import type { RewardCollection } from './source-policy';
import type { Payload, PayloadRequest } from 'payload';

const relationId = (value: unknown): number | undefined => {
  const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
  return typeof id === 'number' && id > 0 ? id : undefined;
};
function currentTime(doc: Record<string, unknown>, fallback: string) {
  return typeof doc.createdAt === 'string' ? doc.createdAt : fallback;
}
function visible(doc: Record<string, unknown>) {
  return (
    !doc.deletedAt &&
    !doc.hiddenAt &&
    doc.status !== 'hidden' &&
    doc.status !== 'pending' &&
    doc.status !== 'rejected' &&
    doc.linkedPublished !== false
  );
}
function fact(
  userId: number,
  type: BadgeEventType,
  collection: string,
  id: number | string,
  occurredAt: string,
  data?: Record<string, unknown>,
  subjectId = String(id),
  actorId?: number,
): BadgeFact {
  return {
    userId,
    type,
    subjectCollection: collection,
    subjectId,
    occurredAt,
    key: `${userId}:${type}:${collection}:${subjectId}`,
    data: { ...data, sourceId: String(id) },
    actorId,
  };
}
async function read(
  payload: Payload,
  collection: RewardCollection,
  id: number,
  req?: PayloadRequest,
) {
  const found = (
    await payload.find({
      collection,
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { id: { equals: id } },
    })
  ).docs[0];
  return found ? ({ ...found } as Record<string, unknown>) : undefined;
}
export async function badgeFactsForSource(
  payload: Payload,
  collection: RewardCollection,
  id: number,
  occurredAt: string,
  req?: PayloadRequest,
): Promise<BadgeFact[]> {
  const raw = await read(payload, collection, id, req);
  if (!raw) return [];
  const doc = { ...raw } as Record<string, unknown>;
  const at = currentTime(doc, occurredAt);
  const userId = relationId(doc.user ?? doc.author);
  const facts: BadgeFact[] = [];
  switch (collection) {
    case 'users':
      if (doc.deletedAt || doc.bannedAt || doc.anonymizedAt) break;
      facts.push(fact(id, 'Registered', collection, id, at));
      if (doc.avatar) facts.push(fact(id, 'AvatarAdded', collection, id, occurredAt));
      if (Array.isArray(doc.interests) && doc.interests.length)
        facts.push(fact(id, 'InterestsPicked', collection, id, occurredAt));
      break;
    case 'threads':
      if (!userId || !visible(doc) || doc.linkedCollection) break;
      facts.push(fact(userId, 'ThreadCreated', collection, id, at));
      facts.push(fact(userId, 'PostCreated', collection, id, at));
      break;
    case 'posts_forum': {
      if (!userId || !visible(doc)) break;
      const threadId = relationId(doc.thread);
      if (!threadId) break;
      const thread = await read(payload, 'threads', threadId, req);
      if (!thread || !visible({ ...thread })) break;
      facts.push(fact(userId, 'ReplyCreated', collection, id, at, { threadId }));
      break;
    }
    case 'reactions': {
      const actorId = relationId(doc.user);
      const targetId = relationId(doc.targetId);
      const targetCollection = doc.targetCollection;
      if (
        !actorId ||
        !targetId ||
        !['threads', 'posts_forum', 'fanUploads'].includes(String(targetCollection))
      )
        break;
      const targetType = z.enum(['threads', 'posts_forum', 'fanUploads']).parse(targetCollection);
      const target = await read(payload, targetType, targetId, req);
      if (!target || !visible({ ...target })) break;
      const ownerId = relationId(target.author);
      const threadId =
        'thread' in target
          ? relationId(target.thread)
          : targetType === 'threads'
            ? targetId
            : undefined;
      if (threadId && targetType === 'posts_forum') {
        const thread = await read(payload, 'threads', threadId, req);
        if (!thread || !visible({ ...thread })) break;
      }
      const data = {
        targetCollection: targetType,
        targetId: String(targetId),
        threadId: threadId ? String(threadId) : undefined,
      };
      const subjectId = `${actorId}:${targetType}:${targetId}`;
      facts.push(fact(actorId, 'ReactionGiven', collection, id, at, data, subjectId));
      if (ownerId && ownerId !== actorId)
        facts.push(fact(ownerId, 'ReactionReceived', collection, id, at, data, subjectId, actorId));
      break;
    }
    case 'fanUploads': {
      if (!userId || !visible(doc) || doc.status !== 'approved') break;
      facts.push(fact(userId, 'UploadApproved', collection, id, at));
      if (doc.source === 'fanCam') facts.push(fact(userId, 'FanCamCreated', collection, id, at));
      const contestId = relationId(doc.contest);
      if (contestId)
        facts.push(
          fact(
            userId,
            'ContestEntered',
            collection,
            id,
            at,
            { contestId },
            `${contestId}:${userId}`,
          ),
        );
      break;
    }
    case 'contests': {
      if (doc._status !== 'published' || canonicalContestStatus(String(doc.status)) !== 'closed')
        break;
      const winnerId = relationId(doc.winnerUpload);
      if (!winnerId) break;
      const winner = await read(payload, 'fanUploads', winnerId, req);
      if (!winner || winner.status !== 'approved' || winner.deletedAt) break;
      const winnerUserId = relationId(winner.author);
      if (winnerUserId)
        facts.push(
          fact(winnerUserId, 'ContestWon', 'contests', id, occurredAt, {
            contestId: id,
            targetCollection: 'fanUploads',
            targetId: String(winnerId),
          }),
        );
      break;
    }
    case 'subscriptions':
      if (
        !userId ||
        !['active', 'canceled'].includes(String(doc.status)) ||
        !doc.currentPeriodEnd ||
        Date.parse(String(doc.currentPeriodEnd)) <= Date.now()
      )
        break;
      facts.push(
        fact(userId, 'SubscriptionActivated', collection, id, String(doc.currentPeriodStart ?? at)),
      );
      break;
    case 'eventAttendance':
      if (userId && doc.type === 'attended' && doc.verifiedAt)
        facts.push(
          fact(userId, 'EventAttendanceVerified', collection, id, String(doc.verifiedAt), {
            eventId: relationId(doc.event),
          }),
        );
      break;
    case 'courseEnrollments':
      if (
        userId &&
        doc.source !== 'manual' &&
        (!doc.expiresAt || Date.parse(String(doc.expiresAt)) > Date.now())
      )
        facts.push(fact(userId, 'CoursePurchased', collection, id, String(doc.grantedAt ?? at)));
      if (userId && doc.completedAt)
        facts.push(fact(userId, 'CourseCompleted', collection, id, String(doc.completedAt)));
      break;
    case 'orders':
      if (userId && doc.status === 'delivered')
        facts.push(fact(userId, 'MerchOrderCompleted', collection, id, at));
      break;
    case 'fanOfMonth':
      if (userId && typeof doc.month === 'string' && doc.month <= occurredAt.slice(0, 7))
        facts.push(fact(userId, 'FanOfMonth', collection, id, `${doc.month}-01T00:00:00.000Z`));
      break;
    case 'tracks':
      break;
  }
  return facts;
}

export async function releaseDayFact(
  payload: Payload,
  trackId: number,
  userId: number,
  occurredAt: string,
): Promise<BadgeFact | undefined> {
  const track = await read(payload, 'tracks', trackId);
  if (!track || track._status !== 'published') return;
  const albumId = relationId(track.album);
  if (!albumId) return;
  const albums = await payload.find({
    collection: 'albums',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { equals: albumId } },
  });
  const album = albums.docs[0];
  if (!album || album._status !== 'published' || !album.isPublished) return;
  const release = album.releaseDate ? Date.parse(album.releaseDate) : NaN;
  const listened = Date.parse(occurredAt);
  if (!Number.isFinite(release) || listened < release || listened >= release + 86_400_000) return;
  return fact(userId, 'ReleaseDayListened', 'tracks', trackId, occurredAt);
}
