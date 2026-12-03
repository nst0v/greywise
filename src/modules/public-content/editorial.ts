import { lexicalText, record, rows, text } from './sanitize';

export function headingId(value: string, index: number): string {
  return `${
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/gu, '') || 'section'
  }-${index}`;
}
export function tableOfContents(value: unknown): { title: string; id: string; level: string }[] {
  return rows(record(record(value).root).children).flatMap((node, index) =>
    node.type === 'heading'
      ? [
          {
            title: lexicalText(node),
            id: headingId(lexicalText(node), index),
            level: text(node.tag),
          },
        ]
      : [],
  );
}
export function checkoutUrl(
  value: string,
  slug: string,
  tariff: string,
  locale: string,
): string | undefined {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
      return undefined;
    for (const [key, entry] of Object.entries({
      utm_source: 'greywiese-portal',
      utm_medium: 'course',
      utm_campaign: slug,
      utm_content: tariff,
      locale,
    }))
      url.searchParams.set(key, entry);
    return url.toString();
  } catch {
    return undefined;
  }
}
export function eventGoogleUrl(event: {
  title: string;
  startsAt?: string;
  venue?: string;
  city?: string;
  description: string;
}): string | undefined {
  if (!event.startsAt) return undefined;
  const starts = new Date(event.startsAt);
  if (!Number.isFinite(starts.getTime())) return undefined;
  const date = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}/gu, '');
  const url = new URL('https://calendar.google.com/calendar/render');
  for (const [key, value] of Object.entries({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${date(starts)}/${date(starts)}`,
    location: [event.venue, event.city].filter(Boolean).join(', '),
    details: event.description,
  }))
    url.searchParams.set(key, value);
  return url.toString();
}
