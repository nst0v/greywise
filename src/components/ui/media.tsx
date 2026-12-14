import dynamic from 'next/dynamic';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { getCommonMessages } from '@/i18n/common';
import { isPageHref } from '@/modules/i18n/path';
import { blurhashPlaceholder } from '@/modules/uploads/blur-placeholder';

import { EmptyState } from './primitives';

import type { CSSProperties } from 'react';

const ImageWithFallback = dynamic(() =>
  import('./image-with-fallback').then((module) => module.ImageWithFallback),
);
const exampleCard = {
  ru: getCommonMessages('ru').mediaPlaceholder.exampleCard,
  uk: getCommonMessages('uk').mediaPlaceholder.exampleCard,
};

export type ArtistImageProps = {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  placeholderLabel: string;
  fallbackLabel?: string;
  aspect?: '9:16' | '4:5' | '1:1' | '16:9';
  focalPoint?: { x: number; y: number };
  blurDataURL?: string;
  blurhash?: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
};

export function ArtistImage({
  src,
  fallbackSrc,
  alt,
  placeholderLabel,
  fallbackLabel,
  aspect = '4:5',
  focalPoint,
  blurDataURL,
  blurhash,
  priority = false,
  sizes = '(min-width: 768px) 40vw, 90vw',
  className = '',
}: ArtistImageProps) {
  const blur = blurDataURL ?? blurhashPlaceholder(blurhash);
  const placeholder = blur ? 'blur' : 'empty';
  const fetchPriority = priority ? 'high' : undefined;
  const [width, height] = aspect.split(':');
  const style = { '--image-aspect': `${width} / ${height}` } as CSSProperties;
  const x = focalPoint ? Math.min(100, Math.max(0, focalPoint.x)) : 50;
  const y = focalPoint ? Math.min(100, Math.max(0, focalPoint.y)) : 50;
  const fallback = fallbackLabel ? (
    <div className="artist-image__placeholder" role="img" aria-label={alt || placeholderLabel}>
      {fallbackLabel}
    </div>
  ) : (
    <div className="artist-image__placeholder" role="img" aria-label={alt || placeholderLabel}>
      <span className="example-image-ru" lang="ru">
        {exampleCard.ru}
      </span>
      <span className="example-image-uk" lang="uk">
        {exampleCard.uk}
      </span>
    </div>
  );
  return (
    <div className={`artist-image ${className}`} style={style}>
      {src ? (
        <ImageWithFallback
          key={src}
          src={src}
          unoptimized={src.startsWith('/api/fans/media/')}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          fetchPriority={fetchPriority}
          placeholder={placeholder}
          blurDataURL={blur}
          style={{ objectPosition: `${x}% ${y}%` }}
          fallbackSrc={fallbackSrc}
          fallback={fallback}
        />
      ) : (
        fallback
      )}
    </div>
  );
}

type PlayerProps = { title: string; emptyLabel: string } & (
  | { src?: string; kind?: 'audio'; transcript?: { href: string; label: string } }
  | { src?: undefined; kind: 'video' }
  | { src: string; kind: 'video'; captions: { src: string; language: string; label: string } }
);

export function Player(props: PlayerProps) {
  const transcript = props.kind !== 'video' ? props.transcript : undefined;
  const TranscriptLink = transcript && isPageHref(transcript.href) ? NextLink : 'a';
  return (
    <section className="brand-player" aria-label={props.title}>
      {props.src ? (
        props.kind === 'video' ? (
          <video controls preload="none" aria-label={props.title} src={props.src}>
            <track
              kind="captions"
              src={props.captions.src}
              srcLang={props.captions.language}
              label={props.captions.label}
              default
            />
          </video>
        ) : (
          <>
            {/* Native audio does not render text tracks; speech sources supply a transcript link. */}
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio controls preload="none" aria-label={props.title} src={props.src} />
            {props.transcript && (
              <TranscriptLink href={props.transcript.href}>{props.transcript.label}</TranscriptLink>
            )}
          </>
        )
      ) : (
        <EmptyState title={props.title} description={props.emptyLabel} />
      )}
    </section>
  );
}
