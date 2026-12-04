import { forumBodyText } from '@/modules/forum/markdown';
import { relationId } from '@/modules/public-content/sanitize';

import type { CollectionBeforeChangeHook } from 'payload';

export const checkCommunityContent: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
  collection,
  req,
}) => {
  if (
    !req.user ||
    req.context.forumModeration === true ||
    data.linkedId ||
    originalDoc?.linkedId ||
    data.deletedAt
  )
    return data;
  if (req.context.moderationChecked === true) {
    delete req.context.moderationChecked;
    return data;
  }
  if (
    operation === 'update' &&
    !['body', 'markdown', 'title', 'images', 'caption', 'textBody', 'externalUrl'].some(
      (key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]),
    )
  )
    return data;
  const [{ assertCommunityRules }, { ModerationPipeline }] = await Promise.all([
    import('@/modules/account/safety'),
    import('@/modules/forum/moderation'),
  ]);
  await assertCommunityRules(req.payload, req, req.user);
  const values = { ...originalDoc, ...data };
  const authorId = relationId(values.author);
  if (!authorId) return data;
  const author =
    authorId === req.user.id
      ? req.user
      : await req.payload.findByID({
          collection: 'users',
          id: authorId,
          req,
          overrideAccess: true,
          depth: 0,
        });
  const body =
    collection.slug === 'fanUploads'
      ? `${values.caption ?? ''}\n${values.textBody ?? ''}\n${values.externalUrl ?? ''}`
      : `${typeof values.title === 'string' ? values.title : ''}\n${forumBodyText(values.body, typeof values.markdown === 'string' ? values.markdown : undefined)}`;
  const moderation = await ModerationPipeline.check(
    {
      body,
      author,
      language: values.language === 'uk' ? 'uk' : 'ru',
      images:
        collection.slug === 'fanUploads' && values.kind !== 'text'
          ? [values.originalKey ?? values.externalUrl]
          : Array.isArray(values.images)
            ? values.images
            : [],
      ...(operation === 'update'
        ? {
            exclude: {
              collection:
                collection.slug === 'threads'
                  ? 'threads'
                  : collection.slug === 'fanUploads'
                    ? 'fanUploads'
                    : 'posts_forum',
              id: Number(originalDoc?.id),
            },
          }
        : {}),
    },
    { payload: req.payload, req },
  );
  return {
    ...data,
    ...moderation,
    ...(collection.slug === 'fanUploads' ? { status: 'pending' } : {}),
  };
};
