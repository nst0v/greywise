import { useLayoutEffect, useRef, useState } from 'react';

import {
  atlasSize,
  camera,
  locate,
  panByKey,
  project,
  stepPin,
  world,
  zoomAround,
  zoomAt,
} from '@/modules/fan-map/atlas';

import type { Point, View } from '@/modules/fan-map/atlas';
import type { Pin } from '@/modules/fan-map/schema';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!a) return;
  if (!b) return { ...a, distance: 0 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

function point(node: HTMLElement, e: { clientX: number; clientY: number }) {
  const rect = node.getBoundingClientRect();
  return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
}

export function useAtlas(
  pin: Pin | null,
  initial: View,
  choose?: (pin: Pin) => void,
  expanded = false,
) {
  const [requested, setView] = useState(initial);
  const [bounds, setBounds] = useState({ width: 390, height: 355, measured: false });
  const ref = useRef<HTMLDivElement>(null);
  const lastTap = useRef<(Point & { time: number }) | null>(null);
  const editing = !!choose;
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<(Point & { distance: number; view: View }) | undefined>(undefined);
  const moved = useRef(false);
  const animation = useRef(0);
  const { size, view, maxZoom } = camera(requested, bounds);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () =>
      setBounds({ width: node.clientWidth, height: node.clientHeight, measured: true });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    // Keep ordinary scrolling available on the club page.
    function wheel(event: WheelEvent) {
      if (!node || (!expanded && !editing && !event.ctrlKey && !event.metaKey)) return;
      event.preventDefault();
      cancelAnimationFrame(animation.current);
      const offset = point(node, event);
      const viewport = { width: node.clientWidth, height: node.clientHeight };
      const delta = event.deltaY * (event.deltaMode ? 16 : 1);
      setView((from) => zoomAround(from, viewport, offset, from.zoom * 2 ** (-delta / 280)));
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      node.removeEventListener('wheel', wheel);
      cancelAnimationFrame(animation.current);
    };
  }, [editing, expanded]);

  function flyTo(destination: View) {
    cancelAnimationFrame(animation.current);
    const target = camera(destination, bounds).view;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setView(target);
    const began = performance.now();
    function frame(time: number) {
      const t = Math.min(1, Math.max(0, (time - began) / 260));
      const progress = 1 - (1 - t) ** 3;
      setView(
        t === 1
          ? target
          : {
              x: view.x + (target.x - view.x) * progress,
              y: view.y + (target.y - view.y) * progress,
              zoom: view.zoom * (target.zoom / view.zoom) ** progress,
            },
      );
      if (t < 1) animation.current = requestAnimationFrame(frame);
    }
    animation.current = requestAnimationFrame(frame);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    if (e.pointerType === 'mouse') pointers.current.clear();
    cancelAnimationFrame(animation.current);
    // Keep a tap on its button. A drag belongs to the map, even if a cluster splits.
    const button = e.target instanceof Element && e.target.closest('button');
    (button || e.currentTarget).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, point(e.currentTarget, e));
    const origin = gesture(pointers.current);
    moved.current = pointers.current.size > 1;
    if (moved.current) {
      lastTap.current = null;
      for (const id of pointers.current.keys()) e.currentTarget.setPointerCapture(id);
    }
    if (origin) start.current = { ...origin, view };
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    const origin = gesture(pointers.current);
    start.current = origin ? { ...origin, view } : undefined;
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const from = start.current;
    if (!from || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, point(e.currentTarget, e));
    const to = gesture(pointers.current);
    if (
      !to ||
      (!moved.current &&
        Math.hypot(to.x - from.x, to.y - from.y) < (e.pointerType === 'touch' ? 10 : 5))
    )
      return;
    if (!moved.current) e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = true;
    lastTap.current = null;
    const zoom = Math.min(
      maxZoom,
      from.view.zoom * (from.distance ? to.distance / from.distance : 1),
    );
    if (expanded && zoom === 1 && !from.distance) {
      const size = atlasSize(bounds, 1);
      setView({
        ...from.view,
        x: from.view.x + (from.x - to.x) / size.width,
        y: from.view.y + (from.y - to.y) / size.height,
      });
      return;
    }
    const before = atlasSize(bounds, from.view.zoom);
    const after = atlasSize(bounds, zoom);
    setView(
      zoomAt(
        {
          x: from.view.x + from.x / before.width - to.x / after.width,
          y: from.view.y + from.y / before.height - to.y / after.height,
        },
        zoom,
      ),
    );
  }
  function onClickCapture(e: MouseEvent<HTMLDivElement>) {
    if (e.detail !== 0 && moved.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.detail === 0) {
      choose?.(pin ?? locate(view));
      return;
    }
    const offset = point(e.currentTarget, e);
    if (!choose) {
      const first = lastTap.current;
      lastTap.current = null;
      if (e.target !== e.currentTarget) return;
      if (
        first &&
        e.timeStamp - first.time < 350 &&
        Math.hypot(first.x - offset.x, first.y - offset.y) < 24
      ) {
        flyTo(zoomAround(view, bounds, offset, view.zoom * 2));
      } else {
        lastTap.current = { ...offset, time: e.timeStamp };
      }
      return;
    }
    const at = { x: view.x + offset.x / size.width, y: view.y + offset.y / size.height };
    choose(locate(at));
    if (view.zoom < 3) flyTo(zoomAt(at, 6));
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      cancelAnimationFrame(animation.current);
      if (choose) {
        const next = stepPin(pin ?? locate(view), e.key, e.shiftKey);
        choose(next);
        setView(zoomAt(project(next), Math.max(3, view.zoom)));
      } else {
        setView(panByKey(view, bounds, e.key, e.shiftKey));
      }
    } else if (['+', '=', '-', 'Home'].includes(e.key)) {
      e.preventDefault();
      flyTo(e.key === 'Home' ? world : zoomAt(view, view.zoom * (e.key === '-' ? 0.5 : 2)));
    }
  }
  return {
    ref,
    bounds,
    view,
    size,
    maxZoom,
    flyTo,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture,
      onKeyDown,
    },
  };
}
