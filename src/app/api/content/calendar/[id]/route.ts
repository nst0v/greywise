import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { eventCalendar } from '@/modules/content-actions/calendar';
import { localizedUrl } from '@/modules/seo/metadata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.coerce
    .number()
    .int()
    .positive()
    .safeParse((await params).id);
  const locale = z
    .enum(['ru', 'uk'])
    .catch('ru')
    .parse(new URL(request.url).searchParams.get('locale'));
  if (!id.success || !isEnabled('events')) return new Response(null, { status: 404 });
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: request.headers });
  const req = await createLocalReq(
    { user: user ?? undefined, req: { headers: request.headers } },
    payload,
  );
  try {
    const event = await payload.findByID({
      collection: 'events',
      id: id.data,
      locale,
      fallbackLocale: false,
      overrideAccess: false,
      req,
      depth: 0,
    });
    return new Response(
      eventCalendar({
        ...event,
        url: localizedUrl(locale, `/events/${encodeURIComponent(event.slug)}`),
      }),
      {
        headers: {
          'content-type': 'text/calendar; charset=utf-8',
          'content-disposition': `attachment; filename="greywiese-event-${event.id}.ics"`,
          'cache-control': 'private, no-store',
        },
      },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
