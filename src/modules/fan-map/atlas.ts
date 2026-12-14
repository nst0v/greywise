import { roundPin } from './schema';

import type { ColoredPin, Pin, PinColor, FanMapState } from './schema';

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type View = Point & { zoom: number };
export const world: View = { x: 0.5, y: 0.439, zoom: 1 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// Only the gallery map uses the original curved meridians in public/icons/world.svg.
export function galleryPoint({ lat, lng }: Pin): Point {
  return { x: 0.5 + (lng / 360) * (1 - 0.26 * (lat / 90) ** 2), y: (90 - lat) / 180 };
}

// Normalized Web Mercator. Clamp only the drawing, never rewrite a stored polar pin.
export function project({ lat, lng }: Pin): Point {
  const rad = (clamp(lat, -85.05112878, 85.05112878) * Math.PI) / 180;
  return { x: 0.5 + lng / 360, y: clamp(0.5 - Math.asinh(Math.tan(rad)) / (2 * Math.PI), 0, 1) };
}
export function unproject({ x, y }: Point): Pin {
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * clamp(y, 0, 1)))) * 180) / Math.PI,
    lng: clamp((x - 0.5) * 360, -180, 180),
  };
}
export function locate(point: Point): Pin {
  return roundPin(unproject(point));
}
export function samePin(a: Pin | null, b: Pin | null) {
  return a?.lat === b?.lat && a?.lng === b?.lng;
}
export function pinKey({ lat, lng }: Pin) {
  return lat + ',' + lng;
}

export function zoomAt(center: Point, scale: number): View {
  const zoom = clamp(scale, 1, 192);
  return zoom === 1 ? world : { x: clamp(center.x, 0, 1), y: clamp(center.y, 0, 1), zoom };
}

export function atlasSize(bounds: Size, zoom: number): Size {
  const side = Math.max(bounds.width, bounds.height, 1) * zoom;
  return { width: side, height: side };
}

// The highest useful zoom is regional: a public cell is already half a degree wide.
export function camera(request: View, bounds: Size) {
  const maxZoom = Math.min(192, 65536 / atlasSize(bounds, 1).width);
  const zoom = clamp(request.zoom, 1, maxZoom);
  const size = atlasSize(bounds, zoom);
  const dx = bounds.width / (2 * size.width);
  const dy = bounds.height / (2 * size.height);
  const view = { x: clamp(request.x, dx, 1 - dx), y: clamp(request.y, dy, 1 - dy), zoom };
  return { view, size, maxZoom };
}

export function zoomAround(view: View, bounds: Size, offset: Point, scale: number): View {
  const from = camera(view, bounds);
  const to = camera(zoomAt(view, scale), bounds);
  return zoomAt(
    {
      x: from.view.x + offset.x / from.size.width - offset.x / to.size.width,
      y: from.view.y + offset.y / from.size.height - offset.y / to.size.height,
    },
    to.view.zoom,
  );
}

// Arrow keys move the viewport in fixed screen increments, never changing a saved pin.
export function panByKey(view: View, bounds: Size, key: string, fast: boolean): View {
  const zoom = Math.max(2, view.zoom);
  const step = (fast ? 180 : 72) / atlasSize(bounds, zoom).width;
  return camera(
    zoomAt(
      {
        x: view.x + (key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0),
        y: view.y + (key === 'ArrowDown' ? step : key === 'ArrowUp' ? -step : 0),
      },
      zoom,
    ),
    bounds,
  ).view;
}

export function stepPin(pin: Pin, key: string, fast: boolean) {
  const step = fast ? 5 : 0.5;
  const lat = pin.lat + (key === 'ArrowUp' ? step : key === 'ArrowDown' ? -step : 0);
  const lng = pin.lng + (key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0);
  return { lat: clamp(lat, -90, 90), lng: clamp(lng, -180, 180) };
}

export type Group = Point & {
  cells: Pin[];
  count: number;
  colors: PinColor[];
  own?: boolean;
};

export function ownMarker(pin: ColoredPin): Group {
  return {
    ...project(pin),
    cells: [{ lat: pin.lat, lng: pin.lng }],
    count: 1,
    colors: [pin.color],
    own: true,
  };
}

// Start with the viewer's pin so nearby hearts share its anchor instead of hiding the count.
export function groupPins(
  { pins, own }: FanMapState,
  size: Size,
  gap: number,
  ownGap = gap,
): Group[] {
  const buckets = new Map<number, Group[]>();
  const assigned = new Map<string, Group>();
  // Use the visible position at the date line, where the edge pushes buttons inward.
  const inset = gap / 2 + 3;
  const left = (x: number) => clamp(x * size.width, inset, size.width - inset);
  const cell = own ? Math.max(gap, ownGap) : gap;
  const cols = Math.ceil(size.width / cell) + 3;
  const groups: Group[] = [];
  const keyOf = ({ x, y }: Point) =>
    Math.floor((y * size.height) / cell) * cols + Math.floor(left(x) / cell);
  if (own) {
    const marker = ownMarker(own);
    groups.push(marker);
    buckets.set(keyOf(marker), [marker]);
    assigned.set(pinKey(own), marker);
  }
  function groupFor(pin: Pin): Group {
    // Keep every color in one group, even if a later anchor is closer.
    const id = pinKey(pin);
    const existing = assigned.get(id);
    if (existing) return existing;
    const { x, y } = project(pin);
    const key = keyOf({ x, y });
    let closest: Group | undefined;
    let distance = cell;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const candidates = buckets.get(key + i * cols + j);
        if (!candidates) continue;
        for (const group of candidates) {
          const d = Math.hypot(left(group.x) - left(x), (group.y - y) * size.height);
          if (d < distance && (group.own || d < gap)) {
            closest = group;
            distance = d;
          }
        }
      }
    if (!closest) {
      // Anchor the group on an actual location so coastal towns never drift out to sea.
      closest = { x, y, cells: [], count: 0, colors: [] };
      groups.push(closest);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(closest);
      else buckets.set(key, [closest]);
    }
    closest.cells.push({ lat: pin.lat, lng: pin.lng });
    assigned.set(id, closest);
    return closest;
  }
  for (const pin of pins) {
    const count = pin.count - (own?.color === pin.color && samePin(pin, own) ? 1 : 0);
    if (!count) continue;
    const group = groupFor(pin);
    group.count += count;
    if (!group.colors.includes(pin.color)) group.colors.push(pin.color);
  }
  return groups.sort((a, b) => a.y - b.y);
}
