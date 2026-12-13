import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { getCatalog } from '@/i18n/messages';
import { Link } from '@/i18n/navigation';
import { getDiscussion } from '@/modules/content-actions/discussion';

import { DiscussionForm } from './DiscussionForm';

import type { Locale } from '@/i18n/config';

function replyText(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  if ('text' in value && typeof value.text === 'string') return value.text;
  if ('root' in value) return replyText(value.root);
  if ('children' in value && Array.isArray(value.children))
    return value.children.map(replyText).join(' ');
  return '';
}
const replyDate = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(date),
  );
export async function DiscussionPage({
  id,
  locale,
  page = 1,
}: {
  id: number;
  locale: Locale;
  page?: number;
}) {
  const discussion = await getDiscussion(id, locale, new Headers(await headers()), page).catch(
    () => null,
  );
  if (!discussion) notFound();
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['discussion']),
    namespace: 'discussion',
  });
  return (
    <main className="section-shell content-page" id="main-content">
      <div className="section-shell__inner content-reading">
        <h1>{discussion.title}</h1>
        {discussion.replies.length ? (
          discussion.replies.map((reply) => (
            <article className="discussion-reply" key={reply.id}>
              <time dateTime={reply.createdAt}>{replyDate(reply.createdAt, locale)}</time>
              <p>{replyText(reply.body)}</p>
            </article>
          ))
        ) : (
          <p>{t('empty')}</p>
        )}
        <nav>
          {discussion.page > 1 && (
            <NextLink href={`?page=${discussion.page - 1}`}>{t('previous')}</NextLink>
          )}
          {discussion.page < discussion.totalPages && (
            <NextLink href={`?page=${discussion.page + 1}`}>{t('next')}</NextLink>
          )}
        </nav>
        {discussion.authenticated ? (
          <DiscussionForm
            id={id}
            locale={locale}
            copy={{
              reply: t('reply'),
              body: t('body'),
              send: t('send'),
              error: t('error'),
              sent: t('sent'),
            }}
          />
        ) : (
          <Link className="pill-button" href="/auth/login" locale={locale}>
            {t('login')}
          </Link>
        )}
      </div>
    </main>
  );
}
