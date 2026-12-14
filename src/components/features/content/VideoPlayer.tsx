'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';

import { ImageWithFallback } from '@/components/ui/image-with-fallback';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { PublicContent } from '@/modules/public-content/types';
import type { ReactNode } from 'react';

export function VideoPlayer({
  video,
  copy,
  children,
}: {
  video: Pick<
    PublicContent,
    'title' | 'provider' | 'externalId' | 'cover' | 'chapters' | 'isShort'
  >;
  copy: Pick<ContentCopy, 'videoUnavailable' | 'loadVideo' | 'chapters'>;
  children: ReactNode;
}) {
  const [loaded, setLoaded] = useState(false);
  const [startAt, setStartAt] = useState(0);
  if (
    video.provider !== 'youtube' ||
    !video.externalId ||
    !/^[a-zA-Z0-9_-]{11}$/u.test(video.externalId)
  )
    return (
      <>
        <p>{copy.videoUnavailable}</p>
        {children}
      </>
    );
  const embed = `https://www.youtube-nocookie.com/embed/${video.externalId}?autoplay=1&rel=0&playsinline=1&start=${startAt}`;
  return (
    <>
      <div className="content-video" data-short={video.isShort || undefined}>
        {loaded ? (
          <iframe
            title={video.title}
            src={embed}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
        ) : (
          <button
            className="content-video__poster"
            type="button"
            aria-label={copy.loadVideo}
            onClick={() => setLoaded(true)}
          >
            {video.cover ? (
              <ImageWithFallback
                priority
                quality={90}
                fallbackSrc={video.cover.fallbackSrc}
                fallback={null}
                src={video.cover.src}
                alt=""
                fill
                sizes={video.isShort ? '1280px' : '(min-width: 1024px) 1280px, 100vw'}
                style={
                  video.cover.focalPoint
                    ? {
                        objectPosition: `${video.cover.focalPoint.x}% ${video.cover.focalPoint.y}%`,
                      }
                    : undefined
                }
              />
            ) : null}
            <span className="watch-play">
              <Play aria-hidden="true" size={26} className="watch-play-icon" />
            </span>
          </button>
        )}
      </div>
      {children}
      {video.chapters.length ? (
        <nav aria-label={copy.chapters}>
          <ol>
            {video.chapters.map((chapter) => (
              <li key={chapter.startsAt}>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setStartAt(chapter.startsAt);
                    setLoaded(true);
                  }}
                >
                  {`${Math.floor(chapter.startsAt / 60)}:${String(chapter.startsAt % 60).padStart(2, '0')}`}{' '}
                  {chapter.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
    </>
  );
}
