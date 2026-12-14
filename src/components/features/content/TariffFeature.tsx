'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';

import type { ReactNode } from 'react';

type Tip = { id: string; pinned: boolean } | null;
const Tips = createContext<[Tip, (next: Tip) => void] | null>(null);

export function TariffFeatureGroup({ children }: { children: ReactNode }) {
  const state = useState<Tip>(null);
  return <Tips value={state}>{children}</Tips>;
}

export function TariffFeature({
  text,
  tooltip,
  included,
  excludedLabel,
}: {
  text: string;
  tooltip?: string;
  included: boolean;
  excludedLabel: string;
}) {
  const id = useId();
  const row = useRef<HTMLLIElement>(null);
  const ownState = useState<Tip>(null);
  const [tip, setTip] = useContext(Tips) ?? ownState;
  const open = tip?.id === id;

  useEffect(() => {
    if (!open) return;
    const cards = row.current?.closest('.blog-tariffs__cards');
    function close() {
      setTip(null);
    }
    function dismiss(event: Event) {
      if (event.target instanceof Node && !row.current?.contains(event.target)) close();
    }
    function focus(event: FocusEvent) {
      if (event.target instanceof Element && event.target.matches(':focus-visible')) dismiss(event);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    // Closing on pointerdown shifts the next row under the finger before its click.
    document.addEventListener('click', dismiss, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', escape);
    cards?.addEventListener('scroll', close);
    return () => {
      document.removeEventListener('click', dismiss, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', escape);
      cards?.removeEventListener('scroll', close);
    };
  }, [open, setTip]);

  const caption = included ? (
    <span>{text}</span>
  ) : (
    <span>
      <s>{text}</s>
      <span className="sr-only"> {excludedLabel}</span>
    </span>
  );
  return (
    <li
      ref={row}
      className="tariff-feature"
      data-included={included}
      onPointerLeave={() => {
        if (open && !tip.pinned) setTip(null);
      }}
    >
      {tooltip ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            aria-describedby={open ? id : undefined}
            onClick={() => setTip(open && tip.pinned ? null : { id, pinned: true })}
          >
            {caption}
            <span
              className="tariff-feature__help"
              aria-hidden
              onPointerEnter={({ pointerType }) => {
                if (
                  pointerType === 'mouse' &&
                  !open &&
                  window.matchMedia('(min-width: 60rem)').matches
                )
                  setTip({ id, pinned: false });
              }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor">
                <path
                  d="M3.6 3.8A2.4 2.4 0 0 1 6 1.5c2.6 0 3.2 2.9 1.3 4C6.2 6.1 6 6.5 6 7.7"
                  strokeWidth="1.3"
                />
                <circle cx="6" cy="10" r=".8" fill="currentColor" stroke="none" />
              </svg>
            </span>
          </button>
          <div className="tariff-feature__tip" id={id} role="tooltip" hidden={!open}>
            {tooltip}
          </div>
        </>
      ) : (
        caption
      )}
    </li>
  );
}
