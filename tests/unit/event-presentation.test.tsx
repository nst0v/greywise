import { renderToReadableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventDetail } from '@/components/features/content/EventDetail';
import { contentCopy } from '@/modules/public-content/copy';
import { toPublicContent } from '@/modules/public-content/service';

import type { GateState } from '@/modules/public-content/types';

const mocks = vi.hoisted(() => ({ attendees: vi.fn(), works: vi.fn(), going: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/modules/settings/runtime', () => ({
  getSitePolicy: async () => ({ features: { fans: true, fanUploads: true, forum: false } }),
}));
vi.mock('@/modules/content-actions/state', () => ({ isGoing: mocks.going }));
vi.mock('@/modules/public-content/event-community', () => ({
  publicAttendees: mocks.attendees,
  eventWorks: mocks.works,
}));
vi.mock('@/modules/public-content/service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/public-content/service')>()),
  contentViewer: async () => ({}),
}));
vi.mock('@/components/features/content/VipLock', () => ({ VipLock: () => <aside data-locked /> }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));

const copy = contentCopy('uk');
const description = 'Будемо співати біля річки.';
const venue = 'Мала сцена';
const ticket = 'https://tickets.example.invalid/meeting';
async function detail(status: string, gate: GateState) {
  const doc = toPublicContent(
    {
      id: 7,
      title: 'Тиха кімната',
      slug: 'night',
      city: 'Тестове місто',
      venue,
      description,
      startsAt: '2099-12-30T22:15:00Z',
      timezone: 'Europe/Kyiv',
      ticketUrl: ticket,
      status,
    },
    'events',
    'uk',
  );
  const stream = await renderToReadableStream(
    <EventDetail doc={{ ...doc, gate }} copy={copy} view={{}} />,
  );
  return new Response(stream).text();
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.attendees.mockResolvedValue([]);
  mocks.works.mockResolvedValue([]);
  mocks.going.mockResolvedValue(false);
});
describe('meeting information and access', () => {
  it('puts the venue day, calendar and tickets together and reads the description once', async () => {
    const page = await detail('scheduled', 'granted');
    expect(page).toContain('31 грудня');
    expect(page).toContain('00:15');
    expect(page).toContain(ticket);
    expect(page).toContain('/api/content/calendar/7?locale=uk');
    expect(page).toContain(copy.going);
    expect(page).not.toContain(copy.discuss);
    expect(page.split(description)).toHaveLength(2);
  });
  it.each(['teaser', 'upsell'] as const)(
    'does not request private event data at the %s gate',
    async (gate) => {
      const page = await detail('scheduled', gate);
      expect(page).toContain('data-locked');
      for (const text of [venue, description, ticket, copy.going, copy.ics])
        expect(page).not.toContain(text);
      expect(mocks.attendees).not.toHaveBeenCalled();
      expect(mocks.works).not.toHaveBeenCalled();
      expect(mocks.going).not.toHaveBeenCalled();
    },
  );
  it.each([
    ['completed', copy.completedEvent],
    ['canceled', copy.canceledEvent],
    ['postponed', copy.postponedEvent],
  ] as const)(
    'keeps %s information without participation or export links',
    async (status, label) => {
      const page = await detail(status, 'open');
      expect(page).toContain(label);
      expect(page).toContain(description);
      for (const text of [ticket, copy.going, copy.ics]) expect(page).not.toContain(text);
      expect(mocks.going).not.toHaveBeenCalled();
    },
  );
});
