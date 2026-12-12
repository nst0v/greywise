'use client';

import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';

import styles from './chat.module.css';
import { readWindowSizes, resizeFrom, saveWindowSizes } from './window-size';

import type { ChatMode } from './session';
import type { Edge, WindowSize } from './window-size';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';

type Drag = { id: number; x: number; y: number; origin: WindowSize; edge: Edge };

function apply(node: HTMLElement, size?: WindowSize) {
  node.style.setProperty('--chat-width', size ? `${size.width}px` : '');
  node.style.setProperty('--chat-height-choice', size ? `${size.height}px` : '');
}

export function useWindowResize(
  dock: RefObject<HTMLElement | null>,
  mode: ChatMode | null,
  mobile: boolean,
) {
  const t = useTranslations('chat');
  const [sizes, setSizes] = useState(readWindowSizes);
  const [preview, setPreview] = useState(true);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const layout = mobile ? 'mobile' : 'desktop';
  const size = sizes[layout];

  useLayoutEffect(() => {
    const node = dock.current;
    drag.current = null;
    if (!node) return;
    // Keep preferences on the dock in all modes so the exit animation
    // can measure the exact floating destination before it is restored.
    apply(node, size);
    if (!mobile || mode !== 'window') return;
    const visual = window.visualViewport;
    const update = () => {
      if (!node.querySelector('textarea:focus, input:focus')) setPreview(node.clientHeight < 224);
    };
    const fitKeyboard = () => {
      if (!visual) return;
      const hidden = Math.max(0, window.innerHeight - visual.height - visual.offsetTop);
      node.style.setProperty('--keyboard-height', `${hidden}px`);
      node.style.setProperty('--visible-top', `${visual.offsetTop}px`);
    };
    fitKeyboard();
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    visual?.addEventListener('resize', fitKeyboard);
    visual?.addEventListener('scroll', fitKeyboard);
    return () => {
      observer.disconnect();
      visual?.removeEventListener('resize', fitKeyboard);
      visual?.removeEventListener('scroll', fitKeyboard);
      node.style.removeProperty('--keyboard-height');
      node.style.removeProperty('--visible-top');
    };
  }, [dock, mobile, mode, size]);

  function commit(value?: WindowSize) {
    const node = dock.current;
    if (!node) return;
    apply(node, value);
    // Persist the actual constrained size, even if a drag ended outside the viewport.
    const { width, height } = node.getBoundingClientRect();
    const next = { ...sizes, [layout]: value ? { width, height } : undefined };
    setSizes(next);
    saveWindowSizes(next);
  }

  function cancel() {
    if (dock.current) apply(dock.current, size);
    drag.current = null;
  }

  function onKeyDown(event: KeyboardEvent) {
    const node = dock.current;
    if (!node || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Home') {
      event.preventDefault();
      commit();
      return;
    }
    const step = event.shiftKey ? 48 : 16;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    commit(resizeFrom(node.getBoundingClientRect(), 'corner', dx, dy));
  }

  function handle(edge: Edge) {
    return {
      'data-chat-resize': edge,
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (!event.isPrimary || event.button !== 0 || drag.current || !dock.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        moved.current = false;
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          origin: dock.current.getBoundingClientRect(),
          edge,
        };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const start = drag.current;
        if (!start || start.id !== event.pointerId || !dock.current) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (!moved.current && Math.max(Math.abs(dx), Math.abs(dy)) < 3) return;
        moved.current = true;
        apply(dock.current, resizeFrom(start.origin, start.edge, dx, dy));
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        if (drag.current?.id !== event.pointerId) return;
        drag.current = null;
        if (dock.current && moved.current) commit(dock.current.getBoundingClientRect());
      },
      onPointerCancel(event: PointerEvent<HTMLElement>) {
        if (drag.current?.id !== event.pointerId) return;
        cancel();
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      },
      onLostPointerCapture(event: PointerEvent<HTMLElement>) {
        if (drag.current?.id === event.pointerId) cancel();
      },
    };
  }

  const left = handle('left');
  const top = handle('top');
  const corner = handle('corner');
  const hint = size ? t('resetSize') : t('growSize');
  const handles = mode === 'window' && (
    <>
      <span className={styles.edge} aria-hidden {...left} />
      <span className={styles.edge} aria-hidden {...top} />
      <button
        type="button"
        className={styles.grip}
        title={hint}
        aria-label={t('resize')}
        aria-describedby="chat-size-help"
        onKeyDown={onKeyDown}
        {...corner}
        onClick={(event) => {
          if (event.detail && moved.current) return;
          commit(size ? undefined : { width: 448, height: 528 });
        }}
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M3 7l4-4M3 13 13 3M5 17 17 5" />
        </svg>
        <span className="sr-only" id="chat-size-help">
          {hint} {t('resizeKeys')}
        </span>
      </button>
    </>
  );

  return { handles, compact: mobile && mode !== 'expanded' && preview };
}
