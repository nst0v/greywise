import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { isEditor } from '@/access';
import { isEnabled } from '@/config/features';
import { AuthError } from '@/modules/auth/errors';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';

import { isAvailable, isOpen, pickInput, summarize, voteInput } from './model';
import { pollTally } from './tally';

export async function castVote(input: unknown, headers: Headers) {
  if (!isEnabled('polls')) throw new AuthError('forbidden', 404);
  const parsed = voteInput.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const { pollId, optionId, locale } = parsed.data;
  return forumTransaction(headers, async ({ user, payload, req, db }) => {
    if (!canWriteForum(user)) throw new AuthError('forbidden', 403);
    await db.execute(sql`SELECT id FROM polls WHERE id=${pollId} FOR SHARE`);
    const poll = await payload.findByID({
      collection: 'polls',
      id: pollId,
      req,
      locale,
      depth: 0,
      overrideAccess: false,
      fallbackLocale: false,
      disableErrors: true,
    });
    const now = Date.now();
    if (!poll || !isAvailable(poll, now)) throw new AuthError('forbidden', 404);
    if (!isOpen(poll.endsAt, now)) throw new AuthError('expired', 409);
    if (!poll.options.some((option) => option.id === optionId))
      throw new AuthError('validation', 400);

    const previous = await payload.find({
      collection: 'pollVotes',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { user: { equals: user.id }, poll: { equals: poll.id } },
    });
    const vote = previous.docs[0];
    req.context.pollMutation = true;
    if (!vote) {
      await payload.create({
        collection: 'pollVotes',
        req,
        overrideAccess: false,
        depth: 0,
        data: { user: user.id, poll: poll.id, optionId },
      });
    } else if (vote.optionId !== optionId) {
      await payload.update({
        collection: 'pollVotes',
        req,
        overrideAccess: false,
        depth: 0,
        id: vote.id,
        data: { optionId },
      });
    }
    return summarize(poll, await pollTally(db, [poll.id], user.id));
  });
}

export async function setEditorPick(input: unknown, headers: Headers) {
  if (!isEnabled('fans') || !isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
  const parsed = pickInput.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const { id, selected } = parsed.data;
  return forumTransaction(headers, async ({ user, payload, req, db }) => {
    if (!isEditor(user)) throw new AuthError('forbidden', 403);
    await db.execute(sql`SELECT id FROM fan_uploads WHERE id=${id} FOR UPDATE`);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id,
      req,
      overrideAccess: false,
      depth: 0,
      disableErrors: true,
    });
    if (
      !upload ||
      upload.deletedAt ||
      upload.isAdult ||
      upload.status !== 'approved' ||
      upload.processingStatus !== 'ready' ||
      !upload.rightsConfirmed
    )
      throw new AuthError('forbidden', 404);
    if (Boolean(upload.editorPick) !== selected)
      await payload.update({
        collection: 'fanUploads',
        id,
        req,
        overrideAccess: false,
        depth: 0,
        data: { editorPick: selected },
      });
    return { selected };
  });
}
