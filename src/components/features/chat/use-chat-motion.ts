'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

import type { ChatMode } from './session';
import type { RefObject } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const timing = { duration: 300, easing: 'cubic-bezier(0.2,0.7,0.2,1)' };
const full = { clipPath: 'inset(0 round 0px)', transform: 'none' };

function crop(box: DOMRect, small: DOMRect) {
  return {
    // Keep the title bar in view as the bottom edge moves.
    clipPath: `inset(0 0 ${Math.max(0, box.height - small.height)}px ${Math.max(0, box.width - small.width)}px round var(--radius-frame))`,
    transform: `translate(${small.right - box.right}px,${small.top - box.top}px)`,
  };
}

export function useChatMotion(
  mode: ChatMode | null,
  dock: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLDivElement | null>,
) {
  const overlay = useRef<HTMLDivElement>(null);
  const active = useRef<Animation | null>(null);
  const shade = useRef<Animation | null>(null);
  const from = useRef<DOMRect | null>(null);
  const stop = useCallback(() => {
    active.current?.cancel();
    active.current = null;
    shade.current?.cancel();
    shade.current = null;
  }, []);
  const enter = useCallback((target: HTMLElement) => {
    const source = from.current;
    from.current = null;
    if (!source || reduced() || !target.animate) return;
    const box = target.getBoundingClientRect();
    active.current = target.animate([crop(box, source), full], timing);
    shade.current = overlay.current?.animate([{ opacity: 0 }, { opacity: 1 }], timing) ?? null;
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
    return stop;
  }, [mode, dock, enter, stop]);

  function animate(next: ChatMode, commit: () => void) {
    const anchor = dock.current;
    const target = panel.current ?? anchor;
    if (!anchor || !target?.animate || reduced()) {
      commit();
      return;
    }
    if (next === 'expanded' || mode === 'closed') {
      stop();
      from.current = target.getBoundingClientRect();
      commit();
      return;
    }
    // An immediate Escape should shrink from the current frame, even mid-opening.
    const { clipPath, transform } = getComputedStyle(target);
    const start = active.current?.playState === 'running' ? { clipPath, transform } : full;
    const opacity = overlay.current ? getComputedStyle(overlay.current).opacity : '1';
    stop();
    const box = target.getBoundingClientRect();
    // Measure the exact CSS destination, including mobile tabs, safe areas,
    // short viewports, and fractional rem sizes, without painting this probe.
    const current = anchor.dataset.chat;
    anchor.dataset.chat = next;
    const destination = anchor.getBoundingClientRect();
    anchor.dataset.chat = current;
    const options = { ...timing, fill: 'forwards' } as const;
    const exit = target.animate([start, crop(box, destination)], options);
    shade.current = overlay.current?.animate([{ opacity }, { opacity: 0 }], options) ?? null;
    active.current = exit;
    exit.onfinish = () => {
      if (active.current === exit) commit();
    };
  }
  return { animate, attach, overlay };
}
