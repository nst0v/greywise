import 'server-only';

import { createLocalReq } from 'payload';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { forumLexicalBody } from '@/modules/forum/markdown';

import { quickPublicationSchema } from './schema';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export async function publishBilingualPost(
  payload: Payload,
  user: User,
  input: unknown,
  requestHeaders?: Headers,
) {
  if (!isEditor(user)) throw new AuthError('forbidden', 403);
  const parsed = quickPublicationSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const { collection, ru, uk } = parsed.data;
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new AuthError('unavailable', 503);
  try {
    const req = await createLocalReq(
      { user, req: { transactionID, ...(requestHeaders ? { headers: requestHeaders } : {}) } },
      payload,
    );
    const data = (value: typeof ru) => ({ title: value.title, body: forumLexicalBody(value.body) });
    const document = await payload.create({
      collection,
      req,
      user,
      overrideAccess: false,
      locale: 'ru',
      draft: true,
      depth: 0,
      data: {
        ...data(ru),
        ...(collection === 'posts' ? { author: user.id } : {}),
        _status: 'draft',
      },
    });
    await payload.update({
      collection,
      id: document.id,
      req,
      user,
      overrideAccess: false,
      locale: 'uk',
      draft: true,
      depth: 0,
      data: data(uk),
    });
    await payload.update({
      collection,
      id: document.id,
      req,
      user,
      overrideAccess: false,
      locale: 'ru',
      depth: 0,
      data: { _status: 'published', publishedAt: new Date().toISOString() },
    });
    await payload.db.commitTransaction(transactionID);
    return { ok: true as const, id: document.id };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
