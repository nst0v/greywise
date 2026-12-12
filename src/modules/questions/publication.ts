import { APIError } from 'payload';

import { isEditor } from '@/access';
import { isEnabled } from '@/config/features';
import { getAdminMessages } from '@/i18n/admin';
import { relationId, text } from '@/modules/public-content/sanitize';

import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload';

async function publicLink(
  req: PayloadRequest,
  collection: 'posts' | 'videos',
  id: number | undefined,
) {
  if (!id || !isEnabled(collection === 'posts' ? 'blog' : 'watch')) return false;
  const { docs } = await req.payload.find({
    collection,
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    locale: req.locale === 'uk' ? 'uk' : 'ru',
    fallbackLocale: false,
    where: {
      id: { equals: id },
      _status: { equals: 'published' },
      or: [
        { publishedAt: { exists: false } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    select: { minLevel: true, title: true, slug: true },
  });
  const doc = docs[0];
  return Boolean(doc?.slug && doc.title && !doc.minLevel);
}

export const prepareAnswer: CollectionBeforeChangeHook = async ({ req, data, originalDoc }) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  if (values.deletedAt || values._status !== 'published') return data;
  const error = getAdminMessages(req.i18n.language).schema.invalid;
  const id = relationId(values.question);
  if (!id || !isEditor(req.user) || values.minLevel) throw new APIError(error, 400);
  const question = await req.payload.findByID({
    collection: 'fanQuestions',
    id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (question.deletedAt || question.status !== 'visible') throw new APIError(error, 400);
  if (
    !text(values.body).trim() &&
    !(await publicLink(req, 'posts', relationId(values.post))) &&
    !(await publicLink(req, 'videos', relationId(values.video)))
  )
    throw new APIError(error, 400);
  return {
    ...data,
    answeredBy: req.user?.id,
    publishedAt: values.publishedAt || new Date().toISOString(),
  };
};
