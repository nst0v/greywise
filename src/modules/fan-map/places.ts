import { fanCities } from '@/modules/fan-creations/cities';

import { pinKey, project, type View, type Size, type Point } from './atlas';
import { otherPlaces } from './place-data';
import { roundPin } from './schema';

import type { Pin } from './schema';
import type { Locale } from '@/i18n/config';

export type Place = Pin & { name: string };

// Fold accents and separators so е/ё, apostrophes and phone keyboards all work.
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}]/gu, '');
}

function place(ru: string, uk: string, latin: string, lat: number, lng: number) {
  return { ru, uk, lat, lng, keys: [ru, uk, latin].map(normalize) };
}

// Search and location labels stay on the device.
const index = [
  ...fanCities.map(({ ru, uk, id, lat, lng }) => place(ru, uk, id, lat, lng)),
  ...otherPlaces.map((row) => place(...row)),
];

// Two towns can share a public cell. Never guess which town the fan picked.
const locations = new Map<string, (typeof index)[number] | null>();
for (const city of index) {
  const key = pinKey(roundPin(city));
  locations.set(key, locations.has(key) ? null : city);
}

export function cityLabel(pin: Pin, locale: Locale): string | undefined {
  return locations.get(pinKey(pin))?.[locale];
}

export function searchPlaces(query: string, locale: Locale): Place[] {
  const term = normalize(query);
  if (!term) return [];
  const exact: Place[] = [];
  const prefixes: Place[] = [];
  const others: Place[] = [];
  for (const city of index) {
    if (!city.keys.some((key) => key.includes(term))) continue;
    const match = { name: city[locale], lat: city.lat, lng: city.lng };
    if (city.keys.includes(term)) exact.push(match);
    else if (city.keys.some((key) => key.startsWith(term))) prefixes.push(match);
    else others.push(match);
  }
  return [...exact, ...prefixes, ...others].slice(0, 6);
}

// Place names are geographical references independent of the anonymous fan pins.
export function mapLabels(
  view: View,
  size: Size,
  locale: Locale,
  { pin, bounds }: { pin: Pin | null; bounds: Size },
) {
  const labels: (Point & { name: string })[] = [];
  const marker = pin && project(pin);
  for (const city of index) {
    const { x, y } = project(city);
    const left = bounds.width / 2 + (x - view.x) * size.width;
    const top = bounds.height / 2 + (y - view.y) * size.height;
    if (top < 5 || top > bounds.height - 24 || left < 0 || left > bounds.width) continue;
    const name = city[locale].split(',')[0] ?? city[locale];
    const halfWidth = name.length * 4 + 8;
    if (left < halfWidth || left > bounds.width - halfWidth) continue;
    // Leave room for the zoom controls and the head of the viewer's pin.
    const narrow = bounds.width <= 768;
    if (
      left + halfWidth > bounds.width - (narrow ? 156 : 64) &&
      top > bounds.height - (narrow ? 80 : 172)
    )
      continue;
    if (marker && Math.abs(marker.x - x) * size.width < halfWidth + 18) {
      const above = (marker.y - y) * size.height;
      if (above > 5 && above < 70) continue;
    }
    if (
      labels.some(
        (label) =>
          Math.abs(label.y - y) * size.height < 36 &&
          Math.abs(label.x - x) * size.width <
            Math.max(92, (label.name.length + name.length) * 4 + 12),
      )
    )
      continue;
    labels.push({ name, x, y });
  }
  return labels;
}
