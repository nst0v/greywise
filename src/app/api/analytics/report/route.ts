import { isEditor } from '@/access';
import { isLocale } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';
import { analyticsCsv } from '@/modules/analytics/csv';
import { getAnalyticsReport } from '@/modules/analytics/report';
import { reportQuerySchema, reportRange } from '@/modules/analytics/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const headers = { 'cache-control': 'private, no-store' };
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: request.headers });
  if (!isEditor(user)) return new Response(null, { status: 403, headers });
  const search = new URL(request.url).searchParams;
  const parsed = reportQuerySchema.safeParse(Object.fromEntries(search));
  const range = parsed.success ? reportRange(parsed.data) : null;
  if (!parsed.success || !range) return new Response(null, { status: 400, headers });
  const report = await getAnalyticsReport(payload, user, range);
  if (parsed.data.format === 'json') return Response.json(report, { headers });
  const chosenLocale = search.get('locale') ?? user?.locale ?? 'ru';
  const locale = isLocale(chosenLocale) ? chosenLocale : 'ru';
  return new Response(analyticsCsv(report, locale), {
    headers: {
      ...headers,
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="analytics-${range.since.slice(0, 10)}.csv"`,
    },
  });
}
