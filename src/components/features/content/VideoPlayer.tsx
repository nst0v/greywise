'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { PublicContent } from '@/modules/public-content/types';

export function VideoPlayer({
  video,
  copy,
}: {
  video: Pick<PublicContent, 'id' | 'title' | 'provider' | 'externalId' | 'cover' | 'chapters'>;
  copy: ContentCopy;
}) {
  const [loaded, setLoaded] = useState(false);
  const [startAt, setStartAt] = useState(0);
  const hosted = useRef<HTMLVideoElement>(null);
  let embed: string | undefined;
  if (video.provider === 'youtube' && /^[a-zA-Z0-9_-]{11}$/u.test(video.externalId ?? ''))
    embed = `https://www.youtube-nocookie.com/embed/${video.externalId}?autoplay=1&start=${startAt}`;
  if (video.provider === 'vk' && /^-?\d+_\d+$/u.test(video.externalId ?? '')) {
    const [owner, id] = video.externalId?.split('_') ?? [];
    embed = `https://vk.com/video_ext.php?oid=${owner}&id=${id}&autoplay=1&t=${startAt}`;
  }
  if (video.externalId?.startsWith('demo-placeholder-'))
    return <p className="content-video__privacy">{copy.noPreview}</p>;
  return (
    <section className="content-video" aria-label={video.title}>
      {loaded ? (
        video.provider === 'file' ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption -- The localized editorial transcript follows this player. */}
            <video
              ref={hosted}
              controls
              autoPlay
              playsInline
              preload="metadata"
              src={`/api/media/video/${video.id}`}
              poster={video.cover?.src}
              aria-label={video.title}
              onLoadedMetadata={() => {
                if (hosted.current) hosted.current.currentTime = startAt;
              }}
            />
          </>
        ) : embed ? (
          <iframe
            title={video.title}
            src={embed}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
        ) : null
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
                    if (hosted.current) hosted.current.currentTime = chapter.startsAt;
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
