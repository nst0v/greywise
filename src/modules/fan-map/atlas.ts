import { roundPin } from './schema';

import type { FanMapState, Pin } from './schema';

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type View = Point & { zoom: number };
export const world: View = { x: 0.5, y: 0.5, zoom: 1 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The meridians in public/icons/world.svg are quadratic curves, narrower at the poles.
const span = (lat: number) => 360 / (1 - 0.26 * (lat / 90) ** 2);
export function project({ lat, lng }: Pin): Point {
  return { x: 0.5 + lng / span(lat), y: (90 - lat) / 180 };
}
export function locate({ x, y }: Point): Pin {
  const lat = clamp(90 - y * 180, -90, 90);
  return roundPin({ lat, lng: clamp((x - 0.5) * span(lat), -180, 180) });
}
export function samePin(a: Pin | null, b: Pin | null) {
  return a?.lat === b?.lat && a?.lng === b?.lng;
}

export function zoomAt(center: Point, scale: number): View {
  const zoom = clamp(scale, 1, 24);
  return zoom === 1 ? world : { x: clamp(center.x, 0, 1), y: clamp(center.y, 0, 1), zoom };
}

export function atlasSize(size: Size, zoom: number): Size {
  const width = Math.min(size.width, size.height * 2.6);
  return { width: width * zoom, height: Math.min(size.height, width / 2) * zoom };
}

export function stepPin(pin: Pin, key: string, fast: boolean) {
  const step = fast ? 5 : 0.5;
  const lat = pin.lat + (key === 'ArrowUp' ? step : key === 'ArrowDown' ? -step : 0);
  const lng = pin.lng + (key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0);
  return { lat: clamp(lat, -90, 90), lng: clamp(lng, -180, 180) };
}

type Group = Point & { count: number };
// Keep the viewer's marker separate. Merge nearby pin heads in screen space, splitting on zoom.
export function groupPins({ pins, own }: FanMapState, size: Size, gap: number): Group[] {
  const buckets = new Map<number, Group[]>();
  const cols = Math.ceil(size.width / gap) + 3;
  const groups: Group[] = [];
  // The anchor is an occupied cell, so a group of coastal towns never drifts out to sea.
  for (const pin of pins) {
    const count = pin.count - (samePin(pin, own) ? 1 : 0);
    if (!count) continue;
    const { x, y } = project(pin);
    const key = Math.floor((y * size.height) / gap) * cols + Math.floor((x * size.width) / gap);
    let closest: Group | undefined;
    let distance = gap;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const candidates = buckets.get(key + i * cols + j);
        if (!candidates) continue;
        for (const group of candidates) {
          const d = Math.hypot((group.x - x) * size.width, (group.y - y) * size.height);
          if (d < distance) {
            closest = group;
            distance = d;
          }
        }
      }
    if (closest) closest.count += count;
    else {
      const group = { x, y, count };
      groups.push(group);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(group);
      else buckets.set(key, [group]);
    }
  }
  return groups.sort((a, b) => a.y - b.y);
}
