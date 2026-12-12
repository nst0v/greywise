import 'server-only';

import { AuthError } from '@/modules/auth/errors';
import { relationId } from '@/modules/public-content/sanitize';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { draftSchema, replySchema } from './policy';
import type { ForumWriteContext } from '@/modules/forum/transaction';
import type { z } from 'zod';

async function answerFor({ payload, req }: ForumWriteContext, question: number) {
  const source = await payload.find({
    collection: 'questionAnswers',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    draft: true,
    where: { question: { equals: question } },
    trash: true,
  });
  const doc = source.docs[0];
  if (doc?.deletedAt) throw new AuthError('validation', 409);
  return doc;
}

export async function prepareDraft(context: ForumWriteContext, data: z.infer<typeof draftSchema>) {
  const { payload, req, user } = context;
  const { id, locale, kind } = data;
  const existing = await answerFor(context, id);
  const options = { req, overrideAccess: false, depth: 0, locale, draft: true };
  if (existing && (data.ru || data.uk)) throw new AuthError('validation', 409);
  if (kind === 'answer' && existing)
    return { ok: true as const, id: existing.id, collection: 'questionAnswers' as const };
  let post = relationId(existing?.post);
  if (kind === 'post') {
    if (!(await getSitePolicy()).features.blog || post) throw new AuthError('validation', 409);
    const created = await payload.create({
      ...options,
      collection: 'posts',
      draft: true,
      data: { author: user.id, _status: 'draft', series: 'answers', format: 'answers' },
    });
    post = created.id;
  }
  const link = {
    question: id,
    post,
    _status: 'draft' as const,
    ...(data[locale] ? { body: data[locale] } : {}),
  };
  const answer = existing
    ? await payload.update({
        ...options,
        collection: 'questionAnswers',
        id: existing.id,
        data: link,
      })
    : await payload.create({ ...options, collection: 'questionAnswers', draft: true, data: link });
  const other = locale === 'ru' ? 'uk' : 'ru';
  if (data[other])
    await payload.update({
      ...options,
      collection: 'questionAnswers',
      locale: other,
      id: answer.id,
      data: { body: data[other] },
    });
  return kind === 'post' && post
    ? { ok: true as const, id: post, collection: 'posts' as const }
    : { ok: true as const, id: answer.id, collection: 'questionAnswers' as const };
}

// First answer only. Further edits go through the versioned CMS form so a stale tab cannot replace a draft.
export async function publishReply(context: ForumWriteContext, data: z.infer<typeof replySchema>) {
  const { payload, req } = context;
  if (await answerFor(context, data.id)) throw new AuthError('validation', 409);
  const options = { collection: 'questionAnswers' as const, req, overrideAccess: false, depth: 0 };
  const saved = await payload.create({
    ...options,
    draft: true,
    locale: 'ru',
    data: { question: data.id, body: data.ru, _status: 'draft' },
  });
  await payload.update({
    ...options,
    id: saved.id,
    draft: true,
    locale: 'uk',
    data: { body: data.uk },
  });
  await payload.update({
    ...options,
    id: saved.id,
    locale: 'ru',
    data: { _status: 'published', publishedAt: new Date().toISOString() },
  });
  return { ok: true as const, id: data.id };
}
