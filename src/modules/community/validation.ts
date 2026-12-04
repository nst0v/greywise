import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';
import { canVoteInContest, validContestTransition } from '@/modules/fan-creations/contest-policy';
import { safeFilterRegex } from '@/modules/moderation/text';

import type { CollectionBeforeValidateHook, PayloadRequest } from 'payload';

const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u);
const month = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/u);
const relation = z
  .union([z.number().int().positive(), z.object({ id: z.number().int().positive() })])
  .transform((value) => (typeof value === 'number' ? value : value.id));

function invalid(req: PayloadRequest): never {
  const messages = getAdminMessages(req.i18n.language);
  throw new APIError(messages.schema.invalidRelations, 400);
}

export const validateCommunityWrite: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  collection,
  req,
  operation,
}) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  if (collection.slug === 'threads' && operation === 'update' && originalDoc) {
    const previousCategory = relation.safeParse(originalDoc.category);
    const nextCategory = relation.safeParse(values.category);
    if (
      !previousCategory.success ||
      !nextCategory.success ||
      (previousCategory.data !== nextCategory.data && req.context.forumModeration !== true)
    )
      invalid(req);
  }
  if (collection.slug === 'notificationPrefs') {
    for (const name of ['quietFrom', 'quietTo']) {
      const value = values[name];
      if (value !== undefined && value !== null && value !== '' && !clock.safeParse(value).success)
        invalid(req);
    }
    if (Boolean(values.quietFrom) !== Boolean(values.quietTo)) invalid(req);
  }
  if (
    collection.slug === 'fanOfMonth' &&
    values.month !== undefined &&
    !month.safeParse(values.month).success
  )
    invalid(req);
  if (
    collection.slug === 'wordFilters' &&
    values.kind === 'regex' &&
    typeof values.pattern === 'string'
  ) {
    if (!safeFilterRegex(values.pattern)) invalid(req);
  }
  if (collection.slug === 'contests' || collection.slug === 'announcements') {
    const start = typeof values.startsAt === 'string' ? Date.parse(values.startsAt) : NaN;
    const end = typeof values.endsAt === 'string' ? Date.parse(values.endsAt) : NaN;
    const votingEnd =
      typeof values.votingEndsAt === 'string' ? Date.parse(values.votingEndsAt) : NaN;
    if (end <= start || votingEnd < end) invalid(req);
  }
  if (collection.slug === 'contests') {
    if (
      operation === 'create' &&
      req.user &&
      !['draft', 'upcoming'].includes(String(values.status ?? 'draft'))
    )
      invalid(req);
    if (
      originalDoc &&
      typeof originalDoc.status === 'string' &&
      typeof values.status === 'string' &&
      !validContestTransition(originalDoc.status, values.status)
    )
      invalid(req);
    const votingStart =
      typeof values.votingStartsAt === 'string'
        ? Date.parse(values.votingStartsAt)
        : Date.parse(String(values.endsAt));
    if (
      votingStart < Date.parse(String(values.endsAt)) ||
      (values.votingEndsAt && votingStart >= Date.parse(String(values.votingEndsAt)))
    )
      invalid(req);
    if (values.status === 'voting' && !values.votingEndsAt) invalid(req);
    if (
      originalDoc &&
      ['closed', 'finished'].includes(String(originalDoc.status)) &&
      relation.safeParse(originalDoc.winnerUpload).success &&
      relation.safeParse(values.winnerUpload).data !==
        relation.safeParse(originalDoc.winnerUpload).data
    )
      invalid(req);
    if (values.winnerUpload) {
      const winnerId = relation.safeParse(values.winnerUpload);
      if (!winnerId.success) invalid(req);
      const winner = await req.payload.findByID({
        collection: 'fanUploads',
        id: winnerId.data,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const winnerContest = relation.safeParse(winner.contest);
      if (
        winner.status !== 'approved' ||
        !winnerContest.success ||
        winnerContest.data !== values.id
      )
        invalid(req);
    }
  }
  if (collection.slug === 'fanUploads') {
    if (values.kind === 'text' && !String(values.textBody ?? values.caption ?? '').trim())
      invalid(req);
    if (
      ['image', 'video'].includes(String(values.kind)) &&
      !values.media &&
      !values.originalKey &&
      !values.externalUrl
    )
      invalid(req);
    if (values.isAdult && values.status === 'approved') invalid(req);
    if (values.originalKey && values.status === 'approved' && values.processingStatus !== 'ready')
      invalid(req);
    if (values.source === 'fanCam' && values.kind !== 'video') invalid(req);
  }
  let normalizedDepth: number | undefined;
  if (collection.slug === 'posts_forum') {
    const parentId = relation.safeParse(values.parent);
    if (operation === 'update' && originalDoc) {
      const oldParent = relation.safeParse(originalDoc.parent);
      const oldThread = relation.safeParse(originalDoc.thread);
      const nextThread = relation.safeParse(values.thread);
      if (
        req.context.forumModeration !== true &&
        ((oldParent.success ? oldParent.data : null) !==
          (parentId.success ? parentId.data : null) ||
          (oldThread.success && nextThread.success && oldThread.data !== nextThread.data))
      )
        invalid(req);
    }
    if (values.parent !== undefined && values.parent !== null && !parentId.success) invalid(req);
    if (parentId.success) {
      if (parentId.data === values.id) invalid(req);
      const parent = await req.payload.findByID({
        collection: 'posts_forum',
        id: parentId.data,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const threadId = relation.safeParse(values.thread);
      const parentThread = relation.safeParse(parent.thread);
      if (
        !threadId.success ||
        !parentThread.success ||
        threadId.data !== parentThread.data ||
        parent.depth >= 3
      )
        invalid(req);
      if (values.depth !== undefined && values.depth !== parent.depth + 1) invalid(req);
      normalizedDepth = parent.depth + 1;
    } else if (values.depth !== undefined && values.depth !== 0) invalid(req);
  }
  if (collection.slug === 'contestVotes') {
    const uploadId = relation.safeParse(values.upload);
    const contestId = relation.safeParse(values.contest);
    if (uploadId.success && contestId.success) {
      const upload = await req.payload.findByID({
        collection: 'fanUploads',
        id: uploadId.data,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (req.user) {
        const voter = relation.safeParse(values.user);
        const contest = await req.payload.findByID({
          collection: 'contests',
          id: contestId.data,
          req,
          overrideAccess: false,
          depth: 0,
        });
        if (
          !voter.success ||
          voter.data !== req.user.id ||
          !canVoteInContest(req.user, contest) ||
          upload.status !== 'approved' ||
          upload.isAdult
        )
          invalid(req);
      }
      const uploadContest = relation.safeParse(upload.contest);
      if (!uploadContest.success || uploadContest.data !== contestId.data) invalid(req);
    }
  }
  return normalizedDepth === undefined ? data : { ...data, depth: normalizedDepth };
};
