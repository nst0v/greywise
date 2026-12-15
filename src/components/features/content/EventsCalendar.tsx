import { ChevronLeft, ChevronRight } from 'lucide-react';

import { PageLink as Link } from '@/components/ui/page-link';
import { eventHref, eventMonth } from '@/modules/public-content/events';

import { EventPoster } from './EventPoster';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type { EventView } from '@/modules/public-content/events';
import type { PublicContent } from '@/modules/public-content/types';

export function EventsCalendar({
  events,
  locale,
  view,
  copy,
}: {
  events: PublicContent[];
  locale: Locale;
  view: EventView;
  copy: ContentCopy;
}) {
  const month = eventMonth(events, locale, view.date);
  if (!month) return <p className="content-empty">{copy.error}</p>;
  const href = (date: string) => eventHref(locale, { ...view, date });
  return (
    <div className="events-calendar">
      <section className="content-month" aria-label={copy.calendar}>
        <header>
          <h2 aria-live="polite">{month.title}</h2>
          {(
            [
              [month.previous, copy.previousMonth, ChevronLeft],
              [month.next, copy.nextMonth, ChevronRight],
            ] as const
          ).map(([target, label, Icon]) =>
            target ? (
              <Link key={label} href={href(target)} scroll={false} aria-label={label}>
                <Icon size={20} aria-hidden />
              </Link>
            ) : (
              <button key={label} type="button" disabled aria-label={label}>
                <Icon size={20} aria-hidden />
              </button>
            ),
          )}
        </header>
        <div className="event-week" aria-hidden>
          {month.weekdays.map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>
        <div className="event-days">
          {Array.from({ length: month.offset }, (_, i) => (
            <span key={i} aria-hidden />
          ))}
          {month.days.map(({ key, number, meetings }) =>
            meetings ? (
              <Link
                key={key}
                href={href(key)}
                scroll={false}
                aria-current={month.selected === key ? 'date' : undefined}
                aria-label={[
                  number,
                  month.title,
                  ...meetings.map((event) => event.city || event.title),
                ].join(' ')}
              >
                <time dateTime={key}>{number}</time>
              </Link>
            ) : (
              <time key={key} dateTime={key}>
                {number}
              </time>
            ),
          )}
        </div>
        <p>{copy.eventDays}</p>
      </section>
      <div className="event-agenda" aria-live="polite">
        {month.meetings.map((doc, index) => (
          <EventPoster
            key={doc.id}
            doc={doc}
            view={{ ...view, date: month.selected }}
            copy={copy}
            priority={index === 0}
          />
        ))}
      </div>
    </div>
  );
}
