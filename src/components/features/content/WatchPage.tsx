import { ArrowRight, ArrowUpRight, LockKeyhole, Play } from 'lucide-react';

import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as Link } from '@/components/ui/page-link';
import { moreVideos } from '@/modules/public-content/service';
import { channelUrl } from '@/modules/public-content/youtube';

import { VideoPlayer } from './VideoPlayer';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type { ContentList, ContentQuery, PublicContent } from '@/modules/public-content/types';
import type { ReactNode } from 'react';
import '@/styles/watch.css';

type VideoProps = { doc: PublicContent; copy: ContentCopy };

function VideoInfo({ doc, copy }: VideoProps) {
  return (
    <div className="watch-info">
      {doc.isShort && <span>{copy.shorts}</span>}
      {doc.publishedAt && <LocalDate value={doc.publishedAt} locale={doc.locale} short />}
    </div>
  );
}

function VideoCard({
  doc,
  copy,
  compact = false,
  priority = false,
}: VideoProps & { compact?: boolean; priority?: boolean }) {
  const Heading = compact ? 'h3' : 'h2';
  const locked = doc.gate === 'teaser' || doc.gate === 'upsell';
  return (
    <article>
      <Link href={'/' + doc.locale + doc.pathname} className="watch-card">
        <div className="watch-thumbnail">
          {doc.cover && (
            <ArtistImage
              {...doc.cover}
              alt=""
              placeholderLabel={doc.title}
              aspect="16:9"
              sizes={
                compact
                  ? '144px'
                  : '(min-width: 1440px) 411px, (min-width: 768px) 31vw, (min-width: 640px) 47vw, 94vw'
              }
              priority={priority}
            />
          )}
          <span className="watch-play">
            {locked ? (
              <LockKeyhole size={17} aria-label={copy.vipPrice} />
            ) : (
              <Play aria-hidden="true" size={16} className="watch-play-icon" />
            )}
          </span>
        </div>
        <div>
          <Heading>{doc.title}</Heading>
          <VideoInfo doc={doc} copy={copy} />
          {!compact && doc.description && <p>{doc.description}</p>}
        </div>
      </Link>
    </article>
  );
}

export function VideoList({
  locale,
  list,
  selected,
  copy,
}: {
  locale: Locale;
  list: ContentList;
  selected: ContentQuery['videoKind'];
  copy: ContentCopy;
}) {
  const path = '/' + locale + '/watch';
  const tabs = [
    { href: path, label: copy.all, current: !selected },
    { href: path + '?type=episodes', label: copy.episodes, current: selected === 'episodes' },
    { href: path + '?type=shorts', label: copy.shorts, current: selected === 'shorts' },
  ];
  return (
    <div className="watch-catalog">
      <header className="watch-toolbar">
        <h1 className="brand-title">{copy.sections.videos}</h1>
        <nav className="segmented-control" aria-label={copy.sections.videos}>
          {tabs.map(({ href, label, current }) => (
            <Link key={href} href={href} aria-current={current ? 'page' : undefined} scroll={false}>
              {label}
            </Link>
          ))}
        </nav>
        <a className="watch-link" href={channelUrl} target="_blank" rel="noopener noreferrer">
          {copy.channelArchive}
          <ArrowUpRight aria-hidden="true" size={17} />
        </a>
      </header>
      {list.docs.length ? (
        <div className="watch-grid">
          {list.docs.map((doc, index) => (
            <VideoCard doc={doc} copy={copy} key={doc.pathname} priority={index === 0} />
          ))}
        </div>
      ) : (
        <p className="content-empty">{list.unavailable ? copy.videoUnavailable : copy.empty}</p>
      )}
    </div>
  );
}

export async function VideoDetail({
  doc,
  copy,
  unlocked,
  children,
}: VideoProps & { unlocked: boolean; children: ReactNode }) {
  const others = await moreVideos(doc.locale, doc.slug);
  const { title, provider, externalId, chapters, cover, isShort } = doc;
  const { loadVideo, videoUnavailable } = copy;
  const heading = (
    <header className="watch-heading">
      <h1>{title}</h1>
      <div className="watch-actions">
        <VideoInfo doc={doc} copy={copy} />
        {unlocked && externalId && (
          <a
            className="watch-link"
            href={'https://www.youtube.com/watch?v=' + externalId}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.openYouTube}
            <ArrowUpRight aria-hidden="true" size={17} />
          </a>
        )}
      </div>
      {doc.subtitle && <p>{doc.subtitle}</p>}
      {doc.description && doc.description.trim() !== doc.subtitle?.trim() && (
        <p>{doc.description}</p>
      )}
    </header>
  );
  return (
    <div className="watch-layout" data-short={isShort || undefined}>
      <article className="watch-main">
        {unlocked ? (
          <VideoPlayer
            key={externalId}
            video={{ title, provider, externalId, cover, chapters, isShort }}
            copy={{ loadVideo, videoUnavailable, chapters: copy.chapters }}
          >
            {heading}
          </VideoPlayer>
        ) : (
          <>
            {cover && <ArtistImage {...cover} placeholderLabel={title} aspect="16:9" priority />}
            {heading}
          </>
        )}
        {children}
      </article>
      <aside className="watch-next" aria-label={copy.moreVideos}>
        <div className="watch-actions">
          {others.length > 0 && <h2>{copy.moreVideos}</h2>}
          <Link className="watch-link" href={'/' + doc.locale + '/watch'}>
            {copy.allVideos}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        {others.map((other) => (
          <VideoCard doc={other} copy={copy} key={other.pathname} compact />
        ))}
      </aside>
    </div>
  );
}
