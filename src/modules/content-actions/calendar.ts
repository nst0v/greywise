import { z } from 'zod';

const input = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  startsAt: z.iso.datetime({ offset: true }),
  timezone: z.string(),
  venue: z.string().optional(),
  city: z.string().optional(),
  url: z.url(),
});
const escaped = (value: string) =>
  value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\r', '');
// Fold UTF-8 by bytes so Cyrillic lines remain valid RFC 5545 content lines.
export function foldCalendarLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let length = 0;
  for (const point of line) {
    const bytes = new TextEncoder().encode(point).length;
    if (length + bytes > 75) {
      parts.push(current);
      current = ' ';
      length = 1;
    }
    current += point;
    length += bytes;
  }
  parts.push(current);
  return parts.join('\r\n');
}
export function eventCalendar(value: unknown, now = new Date()): string {
  const data = input.parse(value);
  const stamp = (date: Date) => date.toISOString().replaceAll(/[-:]|\.\d{3}/gu, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//greywiese//Fan Portal//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:event-${data.id}@${new URL(data.url).hostname}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(new Date(data.startsAt))}`,
    `SUMMARY:${escaped(data.title)}`,
    `LOCATION:${escaped([data.venue, data.city].filter(Boolean).join(', '))}`,
    `URL:${data.url}`,
    `X-WR-TIMEZONE:${escaped(data.timezone)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(foldCalendarLine)
    .join('\r\n');
}
