'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

import type { ChatMode } from './session';
import type { RefObject } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easing = 'cubic-bezier(0.2,0.7,0.2,1)';

function crop(box: DOMRect, small: DOMRect) {
  return {
    clipPath: `inset(${Math.max(0, box.height - small.height)}px 0 0 ${Math.max(0, box.width - small.width)}px round var(--radius-frame))`,
    transform: `translate(${small.right - box.right}px,${small.bottom - box.bottom}px)`,
    opacity: 0.45,
  };
}
const full = { clipPath: 'inset(0 round 0px)', opacity: 1, transform: 'none' };

export function useChatMotion(
  mode: ChatMode | null,
  dock: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLDivElement | null>,
) {
  const active = useRef<Animation | null>(null);
  const from = useRef<DOMRect | null>(null);
  const enter = useCallback((target: HTMLElement) => {
    const source = from.current;
    from.current = null;
    if (!source || reduced() || !target.animate) return;
    const box = target.getBoundingClientRect();
    const grow = source.height < box.height || source.width < box.width;
    active.current = target.animate([grow ? crop(box, source) : { ...full, opacity: 0.45 }, full], {
      duration: grow ? 300 : 135,
      easing,
    });
  }, []);
  const attach = useCallback(
    (target: HTMLDivElement | null) => {
      panel.current = target;
      if (target) enter(target);
    },
    [enter, panel],
  );
  useLayoutEffect(() => {
    // Radix mounts its portal separately. Its ref starts the animation before paint.
    if (dock.current && dock.current.offsetWidth) enter(dock.current);
    return () => {
      active.current?.cancel();
      active.current = null;
    };
  }, [mode, dock, enter]);

  function animate(next: ChatMode, commit: () => void) {
    const anchor = dock.current;
    const target = panel.current ?? anchor;
    if (!anchor || !target?.animate || reduced()) {
      commit();
      return;
    }
    active.current?.cancel();
    const box = target.getBoundingClientRect();
    if (next === 'expanded' || mode === 'closed') {
      from.current = box;
      commit();
      return;
    }
    // Measure the exact CSS destination, including mobile tabs, safe areas,
    // short viewports, and fractional rem sizes, without painting this probe.
    const current = anchor.dataset.chat;
    anchor.dataset.chat = next;
    const destination = anchor.getBoundingClientRect();
    anchor.dataset.chat = current;
    const exit = target.animate([full, crop(box, destination)], {
      duration: 240,
      easing,
      fill: 'forwards',
    });
    active.current = exit;
    exit.onfinish = () => {
      from.current = box;
      commit();
    };
  }
  return { animate, attach };
}
