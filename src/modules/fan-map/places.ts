import { fanCities } from '@/modules/fan-creations/cities';

import { project, type View, type Size, type Point } from './atlas';
import { otherPlaces } from './place-data';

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

// Keep the index in the editor's lazy chunk. No query or city name leaves the device.
const index = [
  ...fanCities.map(({ ru, uk, id, lat, lng }) => place(ru, uk, id, lat, lng)),
  ...otherPlaces.map((row) => place(...row)),
];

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
export function mapLabels(view: View, size: Size, locale: Locale) {
  const labels: (Point & { name: string })[] = [];
  for (const city of index) {
    const { x, y } = project(city);
    if (Math.abs(x - view.x) * view.zoom > 0.6 || Math.abs(y - view.y) * view.zoom > 0.75) continue;
    const name = city[locale].split(',')[0] ?? city[locale];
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
