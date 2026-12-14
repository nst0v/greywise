import { CourseCard, EventCard, PostCard } from '@/components/brand/cards';
import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type { PublicContent } from '@/modules/public-content/types';

const courseStatusLabel = (copy: ContentCopy, status: string) =>
  status === 'soldOut' ? copy.soldOut : status === 'comingSoon' ? copy.comingSoon : copy.available;

export function ContentCards({
  docs,
  locale,
  copy,
  headingLevel = 3,
}: {
  docs: PublicContent[];
  locale: Locale;
  copy: ContentCopy;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="content-grid">
      {docs.map((doc, index) => {
        const common = {
          title: doc.title,
          description: doc.description,
          href: `/${locale}${doc.pathname}`,
          actionLabel: copy.read,
          image: doc.cover,
          headingLevel,
          imageLabel: doc.cover?.alt || undefined,
          meta: doc.category?.title,
        };
        return doc.collection === 'posts' ? (
          <PostCard key={doc.id} {...common} />
        ) : doc.collection === 'courses' ? (
          <CourseCard
            key={doc.id}
            {...common}
            meta={doc.status ? courseStatusLabel(copy, doc.status) : undefined}
          />
        ) : doc.collection === 'events' ? (
          <EventCard
            key={doc.id}
            {...common}
            dateTime={doc.startsAt}
            date={doc.startsAt ? formatContentDate(doc.startsAt, locale, doc.timezone) : undefined}
          />
        ) : (
          <article key={doc.pathname} className="content-grid__item">
            {doc.collection === 'videos' && doc.cover ? (
              <NextLink href={common.href} tabIndex={-1} aria-hidden="true">
                <ArtistImage
                  {...doc.cover}
                  placeholderLabel={doc.title}
                  aspect="16:9"
                  priority={index === 0}
                />
              </NextLink>
            ) : doc.cover ? (
              <ArtistImage
                {...doc.cover}
                placeholderLabel={doc.title}
                aspect="1:1"
                priority={index === 0}
              />
            ) : null}
            <Heading>
              <NextLink href={`/${locale}${doc.pathname}`}>{doc.title}</NextLink>
            </Heading>
            {doc.collection === 'videos' && doc.publishedAt ? (
              <LocalDate value={doc.publishedAt} locale={locale} short />
            ) : doc.releaseDate ? (
              <time dateTime={doc.releaseDate}>{formatContentDate(doc.releaseDate, locale)}</time>
            ) : null}
            {doc.description ? <p>{doc.description}</p> : null}
            <NextLink
              className="pill-button pill-button--outline"
              href={`/${locale}${doc.pathname}`}
            >
              {doc.collection === 'videos' ? copy.watchVideo : copy.read}
            </NextLink>
          </article>
        );
      })}
    </div>
  );
}
export function formatContentDate(value: string, locale: Locale, timezone = 'UTC') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    ...(timezone === 'UTC' ? {} : { timeStyle: 'short' }),
    timeZone: timezone,
  }).format(new Date(value));
}
