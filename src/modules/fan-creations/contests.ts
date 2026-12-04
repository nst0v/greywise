import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { forumTransaction } from '@/modules/forum/transaction';

import { canVoteInContest, canonicalContestStatus } from './contest-policy';

import type { Locale } from '@/i18n/config';

const voteSchema = z.object({
  contestId: z.number().int().positive(),
  uploadId: z.number().int().positive(),
});

export async function voteContest(input: unknown, headers: Headers) {
  if (!isEnabled('contests') || !isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
  const parsed = voteSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    req.context.fanMutation = true;
    await db.execute(sql`SELECT id FROM contests WHERE id=${parsed.data.contestId} FOR SHARE`);
    const contest = await payload.findByID({
      collection: 'contests',
      id: parsed.data.contestId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (!canVoteInContest(user, contest))
      throw new AuthError(user._verified ? 'forbidden' : 'unverified', 403);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id: parsed.data.uploadId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    const contestId = typeof upload.contest === 'number' ? upload.contest : upload.contest?.id;
    if (upload.status !== 'approved' || upload.isAdult || contestId !== contest.id)
      throw new AuthError('validation', 400);
    const previous = await payload.find({
      collection: 'contestVotes',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { user: { equals: user.id }, contest: { equals: contest.id } },
    });
    const vote = previous.docs[0];
    if (vote)
      await payload.update({
        collection: 'contestVotes',
        id: vote.id,
        req,
        overrideAccess: false,
        depth: 0,
        data: { upload: upload.id },
      });
    else
      await payload.create({
        collection: 'contestVotes',
        req,
        overrideAccess: false,
        depth: 0,
        data: { contest: contest.id, upload: upload.id, user: user.id },
      });
    return { ok: true as const, uploadId: upload.id };
  });
}

export async function listContests(
  locale: Locale,
  headers = new Headers(),
  page = 1,
  slug?: string,
) {
  if (!isEnabled('contests')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const req = await createLocalReq({ locale, user: user ?? undefined }, payload);
  const contests = await payload.find({
    collection: 'contests',
    req,
    overrideAccess: false,
    locale,
    depth: 0,
    limit: 12,
    page,
    sort: '-startsAt',
    fallbackLocale: false,
    where: {
      and: [
        { title: { exists: true } },
        { slug: { exists: true } },
        ...(slug ? [{ slug: { equals: slug } }] : []),
      ],
    },
  });
  const votes =
    user && contests.docs.length
      ? await payload.find({
          collection: 'contestVotes',
          req,
          overrideAccess: false,
          depth: 0,
          limit: 12,
          where: {
            user: { equals: user.id },
            contest: { in: contests.docs.map((contest) => contest.id) },
          },
        })
      : null;
  return {
    items: contests.docs.map((contest) => ({
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      rules: contest.rules,
      prize: contest.prize ?? '',
      status: canonicalContestStatus(contest.status),
      startsAt: contest.startsAt,
      endsAt: contest.endsAt,
      votingStartsAt: contest.votingStartsAt ?? contest.endsAt,
      votingEndsAt: contest.votingEndsAt,
      hideVoteCounts: contest.hideVoteCounts ?? true,
      winnerUploadId:
        canonicalContestStatus(contest.status) === 'closed'
          ? typeof contest.winnerUpload === 'number'
            ? contest.winnerUpload
            : contest.winnerUpload?.id
          : undefined,
      artistComment:
        canonicalContestStatus(contest.status) === 'closed' ? (contest.artistComment ?? '') : '',
      votedUploadId: votes?.docs.find(
        (vote) =>
          (typeof vote.contest === 'number' ? vote.contest : vote.contest.id) === contest.id,
      )?.upload,
      canVote: Boolean(user && canVoteInContest(user, contest)),
    })),
    page: contests.page ?? 1,
    totalPages: contests.totalPages,
  };
}

export async function contestVoteCounts(contestId: number, headers = new Headers()) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const req = await createLocalReq({ user: user ?? undefined }, payload);
  const contest = await payload.findByID({
    collection: 'contests',
    id: contestId,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (contest.hideVoteCounts !== false && canonicalContestStatus(contest.status) !== 'closed')
    return null;
  const rows = await payload.db.drizzle.execute(
    sql`SELECT v.upload_id AS id, count(*)::int AS votes FROM contest_votes v JOIN fan_uploads u ON u.id=v.upload_id WHERE v.contest_id=${contest.id} AND u.deleted_at IS NULL AND u.status='approved' AND coalesce(u.is_adult,false)=false GROUP BY v.upload_id`,
  );
  return z.array(z.object({ id: z.number(), votes: z.number() })).parse(rows.rows);
}

export async function listFanOfMonth(locale: Locale, page = 1) {
  if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const records = await payload.find({
    collection: 'fanOfMonth',
    overrideAccess: true,
    locale,
    depth: 0,
    page,
    limit: 12,
    sort: '-month',
    select: { month: true, user: true, note: true },
    where: { month: { less_than_equal: new Date().toISOString().slice(0, 7) } },
  });
  const ids = records.docs.map((record) =>
    typeof record.user === 'number' ? record.user : record.user.id,
  );
  const users = ids.length
    ? await payload.find({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        limit: 12,
        where: {
          id: { in: ids },
          bannedAt: { exists: false },
          deletedAt: { exists: false },
          anonymizedAt: { exists: false },
        },
        select: { nickname: true, privacy: true },
      })
    : null;
  return {
    items: records.docs.flatMap((record) => {
      const user = users?.docs.find(
        (candidate) =>
          candidate.id === (typeof record.user === 'number' ? record.user : record.user.id),
      );
      return user
        ? [
            {
              month: record.month,
              note: record.note ?? '',
              nickname: user.nickname,
              profileHref: user.privacy?.publicProfile ? `/${locale}/fans/${user.nickname}` : null,
            },
          ]
        : [];
    }),
    page: records.page ?? 1,
    totalPages: records.totalPages,
  };
}
