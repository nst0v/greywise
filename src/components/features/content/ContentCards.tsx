import NextLink from 'next/link';

import { CourseCard, EventCard, PostCard } from '@/components/brand/cards';
import { ArtistImage } from '@/components/ui/media';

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
    <div
      className={`content-grid ${docs[0]?.collection === 'posts' ? 'content-grid--editorial' : ''}`}
    >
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
          <article key={doc.id} className="content-grid__item">
            {doc.cover ? (
              <ArtistImage
                {...doc.cover}
                placeholderLabel={doc.title}
                aspect={doc.collection === 'videos' ? '16:9' : '1:1'}
                priority={index === 0}
              />
            ) : null}
            <Heading>
              <NextLink href={`/${locale}${doc.pathname}`}>{doc.title}</NextLink>
            </Heading>
            {doc.releaseDate ? (
              <time dateTime={doc.releaseDate}>{formatContentDate(doc.releaseDate, locale)}</time>
            ) : null}
            {doc.description ? <p>{doc.description}</p> : null}
            <NextLink
              className="pill-button pill-button--outline"
              href={`/${locale}${doc.pathname}`}
            >
              {copy.read}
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
