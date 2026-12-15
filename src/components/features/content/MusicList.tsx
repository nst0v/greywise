import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ImageWithFallback } from '@/components/ui/image-with-fallback';
import { releasesUrl } from '@/modules/public-content/youtube-releases';

import { ContentCards } from './ContentCards';
import { ReleasePlayer } from './ReleasePlayer';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type { MusicCatalog } from '@/modules/public-content/music';
import '@/styles/music.css';

export async function MusicList({
  list,
  locale,
  copy,
}: {
  list: MusicCatalog;
  locale: Locale;
  copy: ContentCopy;
}) {
  const t = await getTranslations({ locale, namespace: 'music' });
  return (
    <div className="music-catalog">
      <header className="music-toolbar">
        <h1 className="brand-title">{copy.sections.albums}</h1>
        <a className="music-link" href={releasesUrl} target="_blank" rel="noopener noreferrer">
          {t('releases')}
          <ArrowUpRight aria-hidden size={17} />
        </a>
      </header>
      {list.releases.length > 0 && (
        <div className="music-grid">
          {list.releases.map(({ playlistId, title, src, fallbackSrc, embed, href }, index) => (
            <h2 key={playlistId}>
              <ReleasePlayer
                title={title}
                label={t('play', { title })}
                close={copy.close}
                openYouTube={copy.openYouTube}
                embed={embed}
                href={href}
              >
                <span className="music-cover" aria-hidden>
                  <ImageWithFallback
                    src={src}
                    fallbackSrc={fallbackSrc}
                    fallback={<span>{title}</span>}
                    alt=""
                    fill
                    priority={index < 2}
                    sizes="(min-width: 1340px) 238px, (min-width: 1100px) 18vw, (min-width: 840px) 23vw, (min-width: 600px) 31vw, 46vw"
                  />
                </span>
              </ReleasePlayer>
            </h2>
          ))}
        </div>
      )}
      {list.docs.length > 0 && (
        <ContentCards docs={list.docs} locale={locale} copy={copy} headingLevel={2} />
      )}
      {!list.docs.length && !list.releases.length && <p className="content-empty">{t('empty')}</p>}
    </div>
  );
}
