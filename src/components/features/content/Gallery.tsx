'use client';
/* eslint-disable @next/next/no-img-element -- Protected images require cookies and must bypass the shared Next image cache. */

import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';

import { blurhashPlaceholder } from '@/modules/uploads/blur-placeholder';

import { MutationButton } from './MutationButton';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { PublicContent } from '@/modules/public-content/types';
import type { CSSProperties, ReactNode } from 'react';

const favoriteAction = 'favorite';
const galleryCollection = 'galleryItems';

export function Gallery({
  items,
  copy,
  locale,
  locks,
  favoriteIds,
}: {
  items: Pick<PublicContent, 'id' | 'title' | 'gate' | 'blurhash'>[];
  copy: ContentCopy;
  locale: string;
  locks: ReactNode[];
  favoriteIds: number[];
}) {
  const [index, setIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panning, setPanning] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; distance: number } | null>(null);
  const accessible = items.filter((item) => item.gate === 'open' || item.gate === 'granted');
  const active = index === null ? undefined : accessible[index];
  function navigate(direction: number) {
    if (!accessible.length) return;
    setIndex((value) => ((value ?? 0) + direction + accessible.length) % accessible.length);
    setZoom(1);
    setPanning({ x: 0, y: 0 });
  }
  return (
    <>
      <div className="content-gallery">
        {items.map((item, itemIndex) => {
          const unlocked = item.gate === 'open' || item.gate === 'granted';
          return (
            <figure
              key={item.id}
              style={
                {
                  '--gallery-blur': `url("${blurhashPlaceholder(item.blurhash) ?? ''}")`,
                } as CSSProperties
              }
              className={
                unlocked
                  ? 'content-gallery__item'
                  : 'content-gallery__item content-gallery__item--locked'
              }
            >
              {unlocked ? (
                <button
                  type="button"
                  aria-label={item.title || copy.photo}
                  onClick={() => {
                    setIndex(accessible.findIndex((photo) => photo.id === item.id));
                    setZoom(1);
                  }}
                >
                  <img
                    src={`/api/media/gallery/${item.id}`}
                    alt={item.title || copy.photo}
                    loading="lazy"
                  />
                </button>
              ) : (
                <>
                  <img
                    src={`/api/media/gallery/${item.id}/preview`}
                    alt={item.title || copy.photo}
                    loading="lazy"
                  />
                  {locks[itemIndex]}
                </>
              )}
              <figcaption>
                {item.title}
                {unlocked ? (
                  <MutationButton
                    kind={favoriteAction}
                    initialActive={favoriteIds.includes(item.id)}
                    collection={galleryCollection}
                    id={item.id}
                    locale={locale}
                    label={copy.favorite}
                    copy={copy}
                  />
                ) : null}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <Dialog.Root
        open={active !== undefined}
        onOpenChange={(value) => {
          if (!value) setIndex(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="brand-overlay" />
          <Dialog.Content
            className="content-lightbox"
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') navigate(1);
              if (event.key === 'ArrowLeft') navigate(-1);
              if (event.key === '+' || event.key === '=')
                setZoom((value) => Math.min(4, value + 0.5));
              if (event.key === '-') setZoom((value) => Math.max(1, value - 0.5));
            }}
          >
            <Dialog.Title className="sr-only">{active?.title || copy.photo}</Dialog.Title>
            <Dialog.Description className="sr-only">{copy.zoomIn}</Dialog.Description>
            <Dialog.Close className="icon-button content-lightbox__close" aria-label={copy.close}>
              {copy.close}
            </Dialog.Close>
            {active ? (
              <div
                className="content-lightbox__stage"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
                  const points = [...pointers.current.values()];
                  const a = points[0],
                    b = points[1];
                  start.current = {
                    x: event.clientX,
                    y: event.clientY,
                    distance: a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
                  };
                }}
                onPointerMove={(event) => {
                  if (!pointers.current.has(event.pointerId)) return;
                  const previous = pointers.current.get(event.pointerId);
                  pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
                  const points = [...pointers.current.values()];
                  const a = points[0],
                    b = points[1];
                  if (a && b && start.current?.distance) {
                    const distance = Math.hypot(a.x - b.x, a.y - b.y);
                    setZoom((value) =>
                      Math.min(
                        4,
                        Math.max(1, (value * distance) / (start.current?.distance || distance)),
                      ),
                    );
                    start.current.distance = distance;
                  } else if (zoom > 1 && previous)
                    setPanning((value) => ({
                      x: value.x + event.clientX - previous.x,
                      y: value.y + event.clientY - previous.y,
                    }));
                }}
                onPointerUp={(event) => {
                  const swipe = start.current && event.clientX - start.current.x;
                  if (pointers.current.size === 1 && zoom === 1 && swipe && Math.abs(swipe) > 60)
                    navigate(swipe > 0 ? -1 : 1);
                  pointers.current.delete(event.pointerId);
                }}
                onPointerCancel={() => pointers.current.clear()}
                role="group"
                aria-label={copy.photo}
              >
                <img
                  src={`/api/media/gallery/${active.id}`}
                  alt={active.title || copy.photo}
                  style={{ transform: `translate(${panning.x}px, ${panning.y}px) scale(${zoom})` }}
                />
              </div>
            ) : null}
            <div className="content-lightbox__controls">
              <button
                className="pill-button pill-button--cream"
                type="button"
                onClick={() => navigate(-1)}
              >
                {copy.previous}
              </button>
              <button
                className="pill-button pill-button--cream"
                type="button"
                aria-label={copy.zoomOut}
                disabled={zoom <= 1}
                onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
              >
                {copy.zoomOut}
              </button>
              <button
                className="pill-button pill-button--cream"
                type="button"
                aria-label={copy.zoomIn}
                disabled={zoom >= 4}
                onClick={() => setZoom((value) => Math.min(4, value + 0.5))}
              >
                {copy.zoomIn}
              </button>
              <button
                className="pill-button pill-button--cream"
                type="button"
                onClick={() => navigate(1)}
              >
                {copy.next}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
