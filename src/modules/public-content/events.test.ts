import { describe, expect, it } from 'vitest';

import { eventCover, eventHref, eventMonth, eventStatus, venueDate } from './events';

import type { PublicContent } from './types';

function meeting(startsAt: string, timezone = 'Europe/Kyiv'): PublicContent {
  return {
    id: 1,
    title: 'Вечір',
    collection: 'events',
    slug: 'night',
    locale: 'uk',
    pathname: '/events/night',
    startsAt,
    timezone,
    alternates: {},
    gate: 'open',
    description: '',
    tags: [],
    pinned: false,
    minLevel: 0,
    links: [],
    episodes: [],
    chapters: [],
    outcomes: [],
    stats: [],
    audience: [],
    layout: [],
    tariffs: [],
    nativeCheckoutEnabled: false,
    minLevelDiscount: 0,
    faqs: [],
    reels: [],
  };
}

describe('event programme', () => {
  it.each([
    [' Киев ', 'kyiv'],
    ['Київ', 'kyiv'],
    ['Варшава', 'warsaw'],
    ['Прага', 'prague'],
    ['БЕРЛІН', 'berlin'],
    ['Берлин', 'berlin'],
  ])('uses the same panorama for %s in either language', (name, id) => {
    expect(eventCover(name)?.src).toBe('/events/' + id + '.webp');
  });
  it('does not use input as a file name or an unverified city as a backdrop', () => {
    expect(eventCover('../kyiv')).toBeUndefined();
    expect(eventCover('Вена')).toBeUndefined();
  });
  it('keeps the selection on the detail page and normalizes bilingual city links', () => {
    const view = { past: true, calendar: true, date: '2028-02-29', city: 'Киев', page: 2 };
    expect(eventHref('uk', view, '/events/night')).toBe(
      '/uk/events/night?tab=past&city=kyiv&view=calendar&date=2028-02-29&page=2',
    );
    expect(eventHref('ru', { city: 'A & B' })).toBe('/ru/events?city=A+%26+B');
    expect(eventHref('uk', { date: view.date, page: 1 })).toBe('/uk/events');
  });
  it('uses the local date at midnight and the correct daylight saving offset', () => {
    expect(venueDate(meeting('2026-12-31T22:15:00Z'), 'ru')).toMatchObject({
      key: '2027-01-01',
      time: '00:15',
      short: '1 января',
    });
    expect(venueDate(meeting('2027-06-01T22:15:00Z', 'Europe/Berlin'), 'uk')).toMatchObject({
      key: '2027-06-02',
      time: '00:15',
      short: '2 червня',
    });
  });
  it('groups meetings, handles leap years and moves between occupied months in either direction', () => {
    const first = meeting('2027-12-10T18:00Z');
    const a = meeting('2028-02-28T22:30Z');
    const b = meeting('2028-02-29T10:30Z');
    const events = [first, a, b];
    expect(eventMonth(events, 'uk', 'bad-date')?.next).toBe('2028-02-29');
    const february = eventMonth(events, 'uk', '2028-02-29');
    expect(february?.offset).toBe(1);
    expect(february?.days).toHaveLength(29);
    expect(february?.meetings).toEqual([a, b]);
    expect(eventMonth(events.reverse(), 'ru')?.previous).toBe('2027-12-10');
    expect(eventMonth([meeting('bad-date')], 'uk')).toBeUndefined();
    expect(eventMonth([], 'uk')).toBeUndefined();
  });
  it('limits participation to scheduled dates that have not passed', () => {
    const event = meeting('2027-01-15T00:00:00Z');
    expect(eventStatus(event, 0)).toBe('scheduled');
    expect(eventStatus(event, Date.UTC(2027, 1, 1))).toBe('completed');
    for (const status of ['completed', 'postponed', 'canceled'])
      expect(eventStatus({ ...event, status }, 0)).toBe(status);
  });
});
