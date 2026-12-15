import { ArrowLeft, ArrowUpRight, CalendarDays, CalendarPlus, MapPin, Ticket } from 'lucide-react';

import { ContentDiscussion } from '@/components/features/forum/ContentDiscussion';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as Link } from '@/components/ui/page-link';
import { isEnabled } from '@/config/features';
import { isGoing } from '@/modules/content-actions/state';
import { eventGoogleUrl } from '@/modules/public-content/editorial';
import { eventWorks, publicAttendees } from '@/modules/public-content/event-community';
import { eventHref, eventStatus, venueDate } from '@/modules/public-content/events';
import { contentViewer } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import { EventLocalTime, ShareButton } from './ContentInteractions';
import { MutationButton } from './MutationButton';
import { RichText } from './RichText';
import { VipLock } from './VipLock';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { EventView } from '@/modules/public-content/events';
import type { PublicContent } from '@/modules/public-content/types';

type Props = { doc: PublicContent; copy: ContentCopy };

function EventPlace({ doc, copy }: Props) {
  const date = venueDate(doc, doc.locale);
  return (
    <div className="event-facts">
      {date && doc.startsAt && (
        <div>
          <CalendarDays size={23} aria-hidden />
          <div>
            <time dateTime={doc.startsAt}>{date.full}</time>
            <p>
              <strong>{date.time}</strong> · {copy.eventTime.toLowerCase()}
              <EventLocalTime
                compact
                startsAt={doc.startsAt}
                timezone={doc.timezone ?? 'UTC'}
                locale={doc.locale}
                copy={copy}
              />
            </p>
          </div>
        </div>
      )}
      <div>
        <MapPin size={23} aria-hidden />
        <div>
          <p>{doc.venue}</p>
          <p>{doc.city}</p>
        </div>
        {doc.mapUrl && (
          <a href={doc.mapUrl} target="_blank" rel="noopener noreferrer">
            {copy.map}
            <ArrowUpRight size={16} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}

async function Participation({ doc, copy, fans }: Props & { fans: boolean }) {
  const viewer = await contentViewer();
  const [going, attendees] = await Promise.all([
    isGoing(viewer, doc.id),
    fans ? publicAttendees(viewer, doc.id) : [],
  ]);
  const google = eventGoogleUrl(doc);
  return (
    <>
      <div className="event-rsvp">
        {attendees.length > 0 && (
          <div className="event-people">
            {attendees.map(({ nickname, image }) => (
              <Link
                key={nickname}
                href={`/${doc.locale}/fans/${encodeURIComponent(nickname)}`}
                aria-label={nickname}
              >
                <ArtistImage
                  {...image}
                  alt=""
                  sizes="44px"
                  placeholderLabel={nickname}
                  aspect="1:1"
                />
              </Link>
            ))}
          </div>
        )}
        <MutationButton
          kind="attendance"
          initialActive={going}
          collection={doc.collection}
          id={doc.id}
          locale={doc.locale}
          label={copy.going}
          copy={copy}
          initialCount={doc.goingCount ?? 0}
          countLabel={copy.goingCount}
        />
        {doc.ticketUrl && (
          <a
            className="pill-button pill-button--ink"
            href={doc.ticketUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Ticket size={18} aria-hidden />
            {copy.tickets}
          </a>
        )}
      </div>
      <div className="event-export">
        <a href={`/api/content/calendar/${doc.id}?locale=${doc.locale}`}>
          <CalendarPlus size={18} aria-hidden />
          {copy.ics}
        </a>
        {google && (
          <a href={google} target="_blank" rel="noopener noreferrer">
            {copy.google}
            <ArrowUpRight size={16} aria-hidden />
          </a>
        )}
      </div>
    </>
  );
}

async function EventWorks({ doc, copy }: Props) {
  const works = await eventWorks(await contentViewer(), doc.id);
  if (!works.length) return null;
  return (
    <section className="event-works">
      <h2>{eventStatus(doc) === 'completed' ? copy.reports : copy.eventWorks}</h2>
      <div>
        {works.map(({ id, src, caption, blurhash }) => (
          <Link href={`/${doc.locale}/fans/videos/${id}`} key={id}>
            <ArtistImage
              src={src}
              alt={caption || copy.eventWorks}
              blurhash={blurhash}
              placeholderLabel={copy.eventWorks}
              aspect="1:1"
              sizes="160px"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

export async function EventDetail({ doc, copy, view }: Props & { view: EventView }) {
  const { locale, gate } = doc;
  const { features } = await getSitePolicy();
  const forum = features.forum && isEnabled('forum');
  const fans = features.fans && isEnabled('fans');
  const uploads = fans && features.fanUploads && isEnabled('fanUploads');
  const status = eventStatus(doc);
  const locked = gate === 'teaser' || gate === 'upsell';
  return (
    <article className="event-detail">
      <div className="event-tools">
        <Link href={eventHref(locale, view)}>
          <ArrowLeft size={18} aria-hidden />
          {copy.sections.events}
        </Link>
        <ShareButton title={[doc.city, doc.title].filter(Boolean).join(' · ')} copy={copy} />
      </div>
      <div className="event-overview">
        <header className="event-scenery">
          {doc.cover && (
            <ArtistImage
              {...doc.cover}
              alt=""
              priority
              aspect="16:9"
              placeholderLabel={doc.city || doc.title}
              sizes="(min-width: 1280px) 700px, (min-width: 960px) 52vw, 95vw"
            />
          )}
          <h1>
            {doc.city || doc.title}
            {doc.city && <span>{doc.title}</span>}
          </h1>
        </header>
        {locked ? (
          <VipLock state={gate} locale={locale} minLevel={doc.minLevel} />
        ) : (
          <div className="event-details">
            {status !== 'scheduled' && (
              <p className="event-status">
                {status === 'completed'
                  ? copy.completedEvent
                  : status === 'canceled'
                    ? copy.canceledEvent
                    : copy.postponedEvent}
              </p>
            )}
            <EventPlace doc={doc} copy={copy} />
            {status === 'scheduled' && doc.startsAt && (
              <Participation doc={doc} copy={copy} fans={fans} />
            )}
          </div>
        )}
      </div>
      {!locked && (
        <>
          <div className="event-story">
            {doc.body || doc.description ? (
              <section>
                <h2>{copy.aboutEvent}</h2>
                {doc.body ? (
                  <RichText value={doc.body} locale={locale} copy={copy} />
                ) : (
                  <p>{doc.description}</p>
                )}
              </section>
            ) : null}
            {forum && (
              <MutationButton
                kind="discuss"
                collection={doc.collection}
                id={doc.id}
                locale={locale}
                label={copy.discuss}
                copy={copy}
              />
            )}
          </div>
          {uploads && <EventWorks doc={doc} copy={copy} />}
          {forum && <ContentDiscussion collection={doc.collection} id={doc.id} locale={locale} />}
        </>
      )}
    </article>
  );
}
