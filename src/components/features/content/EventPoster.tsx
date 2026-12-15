import { ArrowUpRight, CalendarDays, LockKeyhole } from 'lucide-react';

import { ArtistImage } from '@/components/ui/media';
import { PageLink as Link } from '@/components/ui/page-link';
import { eventHref, eventStatus, venueDate } from '@/modules/public-content/events';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { EventView } from '@/modules/public-content/events';
import type { PublicContent } from '@/modules/public-content/types';

export function EventPoster({
  doc,
  copy,
  view,
  priority,
}: {
  doc: PublicContent;
  copy: ContentCopy;
  view: EventView;
  priority: boolean;
}) {
  const date = venueDate(doc, doc.locale);
  const status = eventStatus(doc);
  const locked = doc.gate === 'teaser' || doc.gate === 'upsell';
  return (
    <article>
      <Link className="event-poster" href={eventHref(doc.locale, view, doc.pathname)}>
        {doc.cover && (
          <ArtistImage
            {...doc.cover}
            priority={priority}
            placeholderLabel={doc.city || doc.title}
            aspect="16:9"
            sizes={
              view.calendar
                ? '(min-width: 848px) 810px, 128px'
                : '(min-width: 1280px) 750px, (min-width: 768px) 55vw, 95vw'
            }
          />
        )}
        <div className="event-stamps">
          {date && (
            <time dateTime={doc.startsAt} aria-label={date.full + ' ' + date.time}>
              <CalendarDays size={16} aria-hidden />
              {date.short + (view.calendar ? '' : ' ' + date.key.slice(0, 4)) + ', ' + date.weekday}
              <span>{date.time}</span>
            </time>
          )}
          {status === 'canceled' && <strong>{copy.canceledEvent}</strong>}
          {status === 'postponed' && <strong>{copy.postponedEvent}</strong>}
        </div>
        <div className="event-poster__caption">
          <div>
            <h2>{doc.city || doc.title}</h2>
            {doc.city && <p>{doc.title}</p>}
          </div>
          <span className="event-poster__arrow">
            {locked ? (
              <LockKeyhole size={20} aria-label={copy.vipPrice} />
            ) : (
              <ArrowUpRight size={24} aria-hidden />
            )}
          </span>
        </div>
      </Link>
    </article>
  );
}
