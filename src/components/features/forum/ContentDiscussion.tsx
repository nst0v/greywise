import NextLink from 'next/link';
import { getTranslations } from 'next-intl/server';

import { isEnabled } from '@/config/features';
import { forumBodyText } from '@/modules/forum/markdown';
import { contentViewer } from '@/modules/public-content/service';

import type { Locale } from '@/i18n/config';
import type { ContentCollection } from '@/modules/public-content/types';

export async function ContentDiscussion({
  collection,
  id,
  locale,
}: {
  collection: ContentCollection;
  id: number;
  locale: Locale;
}) {
  if (!isEnabled('forum') || !['videos', 'tracks', 'events', 'posts', 'news'].includes(collection))
    return null;
  const { payload, req } = await contentViewer();
  const result = await payload.find({
    collection: 'threads',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    where: { and: [{ linkedCollection: { equals: collection } }, { linkedId: { equals: id } }] },
    select: { repliesCount: true },
  });
  const thread = result.docs[0];
  if (!thread) return null;
  const [replies, t] = await Promise.all([
    payload.find({
      collection: 'posts_forum',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 3,
      sort: '-createdAt',
      where: {
        and: [
          { thread: { equals: thread.id } },
          { status: { equals: 'visible' } },
          { deletedAt: { exists: false } },
        ],
      },
      select: { body: true, markdown: true },
    }),
    getTranslations({ locale, namespace: 'forum' }),
  ]);
  return (
    <section className="content-related" aria-label={t('title')}>
      <h2>{t('title')}</h2>
      <NextLink
        className="pill-button pill-button--outline"
        href={`/${locale}/community/t/${thread.id}-discussion`}
      >
        {t('replies', { count: thread.repliesCount ?? 0 })}
      </NextLink>
      {replies.docs.map((reply) => (
        <blockquote key={reply.id}>
          {forumBodyText(reply.body, reply.markdown).slice(0, 200)}
        </blockquote>
      ))}
    </section>
  );
}
