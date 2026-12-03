import { describe, expect, it } from 'vitest';

import { eventCalendar, foldCalendarLine } from './calendar';

describe('event calendar', () => {
  it('escapes editor text, retains UTC and never invents an end time', () => {
    const result = eventCalendar(
      {
        id: 1,
        title: 'Песня, вечер; рядом\nс тобой',
        startsAt: '2027-03-20T17:00:00Z',
        timezone: 'Europe/Kyiv',
        venue: 'Сцена',
        url: 'https://example.invalid/ru/events/night',
      },
      new Date('2026-12-03T10:00:00Z'),
    );
    expect(result).toContain('DTSTART:20270320T170000Z\r\n');
    expect(result).toContain('SUMMARY:Песня\\, вечер\\; рядом\\nс тобой');
    expect(result).not.toContain('DTEND');
  });
  it('folds at 75 bytes without splitting Cyrillic code points', () => {
    for (const line of foldCalendarLine('SUMMARY:' + 'Її пісня '.repeat(30)).split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it('rejects invalid external input', () => {
    expect(() => eventCalendar({ id: 0, title: 'bad', startsAt: 'not-a-date' })).toThrow();
  });
});
