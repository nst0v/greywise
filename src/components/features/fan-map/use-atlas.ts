import { useEffect, useRef, useState } from 'react';

import { atlasSize, locate, project, stepPin, zoomAt } from '@/modules/fan-map/atlas';

import type { Point, View } from '@/modules/fan-map/atlas';
import type { Pin } from '@/modules/fan-map/schema';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!a) return;
  if (!b) return { ...a, distance: 0 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

export function useAtlas(pin: Pin | null, initial: View, choose: (pin: Pin) => void) {
  const [view, setView] = useState(initial);
  const [bounds, setBounds] = useState({ width: 1000, height: 400 });
  const ref = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<(Point & { distance: number; view: View }) | undefined>(undefined);
  const moved = useRef(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setBounds({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const size = atlasSize(bounds, view.zoom);
  function point(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  }
  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, point(e));
    const origin = gesture(pointers.current);
    moved.current = pointers.current.size > 1;
    if (origin) start.current = { ...origin, view };
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    pointers.current.delete(e.pointerId);
    const origin = gesture(pointers.current);
    start.current = origin ? { ...origin, view } : undefined;
  }
  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    if (!from || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, point(e));
    const to = gesture(pointers.current);
    if (!to || (!moved.current && Math.hypot(to.x - from.x, to.y - from.y) < 5)) return;
    moved.current = true;
    const zoom = zoomAt(
      from.view,
      from.view.zoom * (from.distance ? to.distance / from.distance : 1),
    ).zoom;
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
  function onClick(e: MouseEvent<HTMLButtonElement>) {
    if (e.detail === 0) return choose(pin ?? locate(view));
    if (moved.current) return;
    const offset = point(e);
    const at = { x: view.x + offset.x / size.width, y: view.y + offset.y / size.height };
    if (at.x < 0 || at.x > 1 || at.y < 0 || at.y > 1) return;
    choose(locate(at));
  }
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const next = stepPin(pin ?? locate(view), e.key, e.shiftKey);
      choose(next);
      setView(zoomAt(project(next), Math.max(3, view.zoom)));
    }
  }
  return {
    ref,
    bounds,
    view,
    size,
    setView,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
      onClick,
      onKeyDown,
    },
  };
}
