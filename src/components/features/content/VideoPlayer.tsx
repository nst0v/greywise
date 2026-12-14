'use client';

import Image from 'next/image';
import { useState } from 'react';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { PublicContent } from '@/modules/public-content/types';

export function VideoPlayer({
  video,
  copy,
}: {
  video: Pick<PublicContent, 'title' | 'provider' | 'externalId' | 'cover' | 'chapters'>;
  copy: ContentCopy;
}) {
  const [loaded, setLoaded] = useState(false);
  const [startAt, setStartAt] = useState(0);
  if (
    video.provider !== 'youtube' ||
    !video.externalId ||
    !/^[a-zA-Z0-9_-]{11}$/u.test(video.externalId)
  )
    return <p className="content-video__privacy">{copy.videoUnavailable}</p>;
  const embed = `https://www.youtube-nocookie.com/embed/${video.externalId}?autoplay=1&rel=0&playsinline=1&start=${startAt}`;
  return (
    <section className="content-video" aria-label={video.title}>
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
            <Image
              src={video.cover.src}
              alt={video.cover.alt || video.title}
              fill
              sizes="(min-width: 768px) 80vw, 100vw"
              style={
                video.cover.focalPoint
                  ? { objectPosition: `${video.cover.focalPoint.x}% ${video.cover.focalPoint.y}%` }
                  : undefined
              }
            />
          ) : null}
          <span className="pill-button pill-button--ink">{copy.loadVideo}</span>
        </button>
      )}
      <p className="content-video__privacy">{copy.embedPrivacy}</p>
      <a
        className="text-button"
        href={`https://www.youtube.com/watch?v=${video.externalId}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {copy.openYouTube}
      </a>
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
    </section>
  );
}
