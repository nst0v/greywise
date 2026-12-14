import { fanCities } from '@/modules/fan-creations/cities';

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
