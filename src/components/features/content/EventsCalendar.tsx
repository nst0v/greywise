import { PageLink as NextLink } from '@/components/ui/page-link';

import type { Locale } from '@/i18n/config';
import type { PublicContent } from '@/modules/public-content/types';

const monthLabel = (value: Date, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    value,
  );
export function EventsCalendar({ events, locale }: { events: PublicContent[]; locale: Locale }) {
  const groups = new Map<string, Map<number, PublicContent[]>>();
  for (const event of events) {
    if (!event.startsAt) continue;
    const local = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: event.timezone ?? 'UTC',
    }).formatToParts(new Date(event.startsAt));
    const year = local.find((part) => part.type === 'year')?.value;
    const month = local.find((part) => part.type === 'month')?.value;
    const day = Number(local.find((part) => part.type === 'day')?.value);
    if (!year || !month || !day) continue;
    const key = `${year}-${month}`;
    const dates = groups.get(key) ?? new Map<number, PublicContent[]>();
    dates.set(day, [...(dates.get(day) ?? []), event]);
    groups.set(key, dates);
  }
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  return (
    <div className="content-calendars">
      {[...groups.entries()].map(([key, dates]) => {
        const [year, month] = key.split('-').map(Number);
        if (!year || !month) return null;
        const start = new Date(Date.UTC(year, month - 1, 1));
        const offset = (start.getUTCDay() + 6) % 7;
        const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
        return (
          <section className="content-month" key={key}>
            <h2>{monthLabel(start, locale)}</h2>
            <div className="content-month__week">
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index}>{weekday.format(new Date(Date.UTC(2026, 0, 5 + index)))}</span>
              ))}
            </div>
            <div className="content-month__days">
              {Array.from({ length: offset }, (_, index) => (
                <span key={`empty-${index}`} aria-hidden="true" />
              ))}
              {Array.from({ length: days }, (_, index) => {
                const day = index + 1;
                return (
                  <div key={day} className="content-month__day">
                    <time dateTime={`${key}-${String(day).padStart(2, '0')}`}>{day}</time>
                    {dates.get(day)?.map((event) => (
                      <NextLink
                        href={`/${locale}${event.pathname}`}
                        key={event.id}
                        title={event.title}
                      >
                        {event.title}
                      </NextLink>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
