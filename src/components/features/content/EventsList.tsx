import { CalendarDays, List } from 'lucide-react';

import { PageLink as Link } from '@/components/ui/page-link';
import { eventCity, eventHref } from '@/modules/public-content/events';
import { getEventCities } from '@/modules/public-content/service';

import { EventCityFilter } from './EventCityFilter';
import { EventPoster } from './EventPoster';
import { EventsCalendar } from './EventsCalendar';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type { EventView } from '@/modules/public-content/events';
import type { ContentList } from '@/modules/public-content/types';

export async function EventsList({
  list,
  locale,
  copy,
  view,
}: {
  list: ContentList;
  locale: Locale;
  copy: ContentCopy;
  view: EventView;
}) {
  const cities = await getEventCities(locale);
  const city = view.city && (eventCity(view.city)?.[locale] ?? view.city);
  const filtered = (value?: string) =>
    eventHref(locale, { calendar: view.calendar, past: view.past, city: value });
  if (city && !cities.includes(city)) cities.push(city);
  return (
    <div className="events-list">
      <header className="events-toolbar">
        <h1 className="brand-title">{copy.sections.events}</h1>
        <nav className="event-period" aria-label={copy.eventPeriod}>
          {[false, true].map((past) => (
            <Link
              key={String(past)}
              href={eventHref(locale, { calendar: view.calendar, city, past })}
              scroll={false}
              aria-current={Boolean(view.past) === past ? 'page' : undefined}
            >
              {past ? copy.past : copy.upcoming}
            </Link>
          ))}
        </nav>
        <EventCityFilter
          label={copy.city}
          selected={city || copy.allCities}
          options={[
            { name: copy.allCities, href: filtered() },
            ...cities.map((name) => ({ name, href: filtered(name) })),
          ]}
        />
        <nav className="segmented-control event-switch" aria-label={copy.eventView}>
          {(
            [
              [false, copy.list, List],
              [true, copy.calendar, CalendarDays],
            ] as const
          ).map(([calendar, label, Icon]) => (
            <Link
              key={label}
              href={eventHref(locale, { ...view, calendar })}
              scroll={false}
              title={label}
              aria-label={label}
              aria-current={Boolean(view.calendar) === calendar ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </header>
      {list.docs.length === 0 ? (
        <div className="events-empty">
          <p>{city ? copy.noCityEvents : view.past ? copy.noPastEvents : copy.noFutureEvents}</p>
          {city && (
            <Link className="pill-button pill-button--outline" href={filtered()}>
              {copy.allCities}
            </Link>
          )}
        </div>
      ) : view.calendar ? (
        <EventsCalendar events={list.docs} locale={locale} copy={copy} view={view} />
      ) : (
        <div className="event-grid">
          {list.docs.map((doc, index) => (
            <EventPoster key={doc.id} doc={doc} view={view} copy={copy} priority={index === 0} />
          ))}
        </div>
      )}
    </div>
  );
}
