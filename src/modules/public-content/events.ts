import { fanCities } from '@/modules/fan-creations/cities';

import type { ContentImage, PublicContent } from './types';
import type { Locale } from '@/i18n/config';

const landscapes = new Map([
  ['kyiv', 56],
  ['warsaw', 35],
  ['prague', 14],
  ['berlin', 43],
]);

export function eventCity(value: string) {
  const name = value.trim().toLowerCase();
  return fanCities.find(
    (city) => city.id === name || city.ru.toLowerCase() === name || city.uk.toLowerCase() === name,
  );
}

export function eventCover(value: string): ContentImage | undefined {
  const city = eventCity(value);
  if (!city) return;
  const y = landscapes.get(city.id);
  if (y === undefined) return;
  return { src: '/events/' + city.id + '.webp', alt: '', focalPoint: { x: 50, y } };
}

export type EventView = {
  calendar?: boolean;
  date?: string;
  city?: string;
  past?: boolean;
  page?: number;
};

export function eventHref(locale: Locale, view: EventView, path = '/events') {
  const params = new URLSearchParams();
  if (view.past) params.set('tab', 'past');
  if (view.city) params.set('city', eventCity(view.city)?.id ?? view.city);
  if (view.calendar) {
    params.set('view', 'calendar');
    if (view.date) params.set('date', view.date);
  }
  if (view.page && view.page > 1) params.set('page', String(view.page));
  return '/' + locale + path + (params.size ? '?' + params.toString() : '');
}

type Schedule = Pick<PublicContent, 'startsAt' | 'timezone'>;

// The calendar day belongs to the venue, including after midnight and across DST changes.
export function venueDate({ startsAt, timezone }: Schedule, locale: Locale) {
  if (!startsAt) return;
  const instant = new Date(startsAt);
  if (Number.isNaN(instant.getTime())) return;
  const timeZone = timezone || 'UTC';
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(instant);
  const key = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
  return {
    key,
    short: format({ day: 'numeric', month: 'long' }),
    weekday: format({ weekday: 'short' }),
    full: format({ day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }),
    time: format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  };
}

export function eventStatus(event: Schedule & Pick<PublicContent, 'status'>, now = Date.now()) {
  if (event.status === 'canceled' || event.status === 'postponed') return event.status;
  return event.status === 'completed' || (event.startsAt && Date.parse(event.startsAt) < now)
    ? 'completed'
    : 'scheduled';
}

export function eventMonth(events: PublicContent[], locale: Locale, requested?: string) {
  const dates = new Map<string, PublicContent[]>();
  for (const event of events) {
    const date = venueDate(event, locale);
    if (!date) continue;
    const items = dates.get(date.key) ?? [];
    items.push(event);
    dates.set(date.key, items);
  }
  const first = dates.keys().next().value;
  if (!first) return;
  const selected = requested && dates.has(requested) ? requested : first;
  const month = selected.slice(0, 7);
  const months = new Map<string, string>();
  for (const key of dates.keys()) {
    const id = key.slice(0, 7);
    if (!months.has(id)) months.set(id, key);
  }
  const ordered = [...months.keys()].sort();
  const index = ordered.indexOf(month);
  const start = new Date(month + '-01T00:00:00Z');
  const label = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  const weekday = label({ weekday: 'short' });
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  return {
    selected,
    meetings: dates.get(selected) ?? [],
    title: label({ month: 'long', year: 'numeric' }).format(start),
    previous: months.get(ordered[index - 1] ?? ''),
    next: months.get(ordered[index + 1] ?? ''),
    offset: (start.getUTCDay() + 6) % 7,
    weekdays: Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2024, 0, i + 1))),
    days: Array.from({ length: days }, (_, i) => {
      const key = month + '-' + String(i + 1).padStart(2, '0');
      return { key, number: i + 1, meetings: dates.get(key) };
    }),
  };
}
