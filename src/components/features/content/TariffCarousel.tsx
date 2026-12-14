'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';

import { TariffFeatureGroup } from './TariffFeature';

import type { KeyboardEvent, ReactNode } from 'react';

function step(track: HTMLDivElement) {
  return (track.scrollWidth - track.clientWidth) / Math.max(1, track.childElementCount - 1);
}

export function TariffCarousel({
  labels,
  label,
  children,
}: {
  labels: string[];
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(labels.length > 1 ? 1 : 0);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const wide = window.matchMedia('(min-width: 60rem)');
    const sync = () => {
      Array.from(node.children).forEach((card, index) => {
        if (!(card instanceof HTMLElement)) return;
        card.inert = !wide.matches && index !== active;
        card.ariaHidden = card.inert ? 'true' : null;
      });
    };
    const position = () => {
      sync();
      if (!wide.matches) node.scrollTo({ left: active * step(node), behavior: 'instant' });
    };
    if (!node.dataset.ready) {
      // The group card is first in the mobile layout until native scrolling is ready.
      node.dataset.ready = 'true';
      position();
    } else sync();
    wide.addEventListener('change', position);
    return () => wide.removeEventListener('change', position);
  }, [active, children]);

  function choose(index: number) {
    const node = track.current;
    if (!node) return;
    node.scrollTo({
      left: index * step(node),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % labels.length;
        break;
      case 'ArrowLeft':
        next = (index - 1 + labels.length) % labels.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = labels.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const button = event.currentTarget.parentElement?.children.item(next);
    if (button instanceof HTMLButtonElement) button.focus();
    choose(next);
  }

  return (
    <>
      <div role="group" aria-label={label} className="blog-tariffs__tabs">
        {labels.map((text, index) => (
          <button
            key={text}
            type="button"
            aria-controls={id}
            aria-pressed={index === active}
            onClick={() => choose(index)}
            onKeyDown={(event) => navigate(event, index)}
          >
            {text}
          </button>
        ))}
      </div>
      <div
        id={id}
        ref={track}
        className="content-tariffs blog-tariffs__cards"
        onScroll={({ currentTarget }) => {
          const width = step(currentTarget);
          if (!width) return;
          const index = Math.round(currentTarget.scrollLeft / width);
          setActive(Math.min(labels.length - 1, Math.max(0, index)));
        }}
      >
        <TariffFeatureGroup>{children}</TariffFeatureGroup>
      </div>
      <div aria-hidden className="blog-tariffs__dots">
        {labels.map((text, index) => (
          <span key={text} data-active={index === active} />
        ))}
      </div>
    </>
  );
}
