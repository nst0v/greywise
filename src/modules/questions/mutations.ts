import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor, isOwner } from '@/access';
import { isEnabled } from '@/config/features';
import { changeCounter } from '@/lib/db/counters';
import { assertCommunityRules } from '@/modules/account/safety';
import { AuthError } from '@/modules/auth/errors';
import { ModerationPipeline } from '@/modules/forum/moderation';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';

import { prepareDraft, publishReply } from './editor';
import { draftSchema, replySchema, stateSchema, submitSchema, targetSchema } from './policy';
import { readQuota } from './quota';

import type { ForumWriteContext } from '@/modules/forum/transaction';

const relations = {
  like: 'questionLikes',
  follow: 'questionFollows',
  bookmark: 'questionBookmarks',
} as const;
export const questionAction = z.enum([
  'submit',
  'like',
  'follow',
  'bookmark',
  'remove',
  'draft',
  'reply',
]);
export class QuestionLimit extends AuthError {
  constructor(public readonly next: string) {
    super('rateLimit', 429);
  }
}

function parse<T>(schema: z.ZodType<T>, input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) throw new AuthError('validation', 400);
  return result.data;
}

async function submit(context: ForumWriteContext, input: unknown) {
  const { payload, req, user, db } = context;
  const data = parse(submitSchema, input);
  const old = await db.execute(
    sql`SELECT id,body,language FROM fan_questions WHERE author_id=${user.id} AND request_id=${data.requestId}`,
  );
  const prior = old.rows[0];
  if (prior) {
    if (prior.body !== data.body || prior.language !== data.language)
      throw new AuthError('validation', 409);
    return { ok: true as const, id: Number(prior.id) };
  }
  await assertCommunityRules(payload, req, user);
  const quota = await readQuota(db, user.id);
  if (!quota.remaining && quota.next) throw new QuestionLimit(quota.next);
  const verdict = await ModerationPipeline.check(
    { author: user, language: data.language, body: data.body },
    context,
  );
  const saved = await payload.create({
    collection: 'fanQuestions',
    req,
    overrideAccess: false,
    depth: 0,
    data: { ...data, author: user.id, ...verdict },
  });
  return { ok: true as const, id: saved.id };
}

async function lockQuestion({ db, payload, req }: ForumWriteContext, id: number) {
  await db.execute(sql`SELECT id FROM fan_questions WHERE id=${id} FOR UPDATE`);
  const question = await payload.findByID({
    collection: 'fanQuestions',
    id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (question.deletedAt) throw new AuthError('forbidden', 404);
  return question;
}

async function react(context: ForumWriteContext, action: keyof typeof relations, input: unknown) {
  const { payload, req, user } = context;
  const { id, active } = parse(stateSchema, input);
  const question = await lockQuestion(context, id);
  if (question.status !== 'visible') throw new AuthError('forbidden', 404);
  if (action === 'bookmark' ? !isEditor(user) : isOwner(user, question.author))
    throw new AuthError('forbidden', 403);
  const collection = relations[action];
  const existing = (
    await payload.find({
      collection,
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { question: { equals: id }, user: { equals: user.id } },
    })
  ).docs[0];
  if (!existing && active)
    await payload.create({
      collection,
      req,
      overrideAccess: false,
      depth: 0,
      data: { user: user.id, question: id },
    });
  else if (existing && !active)
    await payload.delete({ collection, id: existing.id, req, overrideAccess: false });
  const delta = Number(active) - Number(Boolean(existing));
  if (action === 'like' && delta) await changeCounter(req, 'fanQuestions', id, 'likesCount', delta);
  return {
    ok: true as const,
    id,
    active,
    likes: (question.likesCount ?? 0) + (action === 'like' ? delta : 0),
  };
}

export async function mutateQuestion(
  action: z.infer<typeof questionAction>,
  input: unknown,
  headers: Headers,
) {
  if (!isEnabled('questions')) throw new AuthError('forbidden', 404);
  return forumTransaction(headers, async (context) => {
    const { user, payload, req } = context;
    req.context.questionMutation = true;
    if (action === 'remove') {
      const { id } = parse(targetSchema, input);
      const question = await lockQuestion(context, id);
      if (!isOwner(user, question.author)) throw new AuthError('forbidden', 403);
      await payload.update({
        collection: 'fanQuestions',
        id,
        req,
        overrideAccess: false,
        depth: 0,
        data: { deletedAt: new Date().toISOString() },
      });
      return { ok: true as const, id };
    }
    if (!canWriteForum(user)) throw new AuthError('forbidden', 403);
    if (action === 'submit') return submit(context, input);
    if (action === 'draft' || action === 'reply') {
      if (!isEditor(user)) throw new AuthError('forbidden', 403);
      const data = parse(targetSchema.strip(), input);
      const question = await lockQuestion(context, data.id);
      if (question.status !== 'visible') throw new AuthError('forbidden', 404);
      return action === 'draft'
        ? prepareDraft(context, parse(draftSchema, input))
        : publishReply(context, parse(replySchema, input));
    }
    return react(context, action, input);
  });
}
