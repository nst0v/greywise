import { z } from 'zod';

export const analyticsCookie = 'greywiese_analytics';
export const analyticsConsentCookie = 'greywiese_analytics_consent';
export const retentionDays = 90;
export const visitorTokenSchema = z.uuid();
export const shortLinkSlugSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/u);
const marketingValue = z
  .string()
  .trim()
  .max(120)
  .regex(/^[\p{L}\p{N}_. :+-]*$/u)
  .catch('');
const pagePathSchema = z
  .string()
  .max(512)
  .regex(/^\/(?!\/)[^\\\u0000-\u0020?#]*$/u);
export const publicPathSchema = pagePathSchema.refine((value) => {
  try {
    const decoded = decodeURIComponent(value);
    return (
      pagePathSchema.safeParse(decoded).success &&
      !decoded.split('/').some((part) => part === '.' || part === '..') &&
      !/^\/(?:ru\/|uk\/)?(?:admin|api|go)(?:\/|$)/u.test(decoded)
    );
  } catch {
    return false;
  }
});
export const visitSchema = z
  .object({
    path: pagePathSchema,
    locale: z.enum(['ru', 'uk']),
    referrer: z.string().max(2048).optional(),
    utmSource: marketingValue,
    utmMedium: marketingValue,
    utmCampaign: marketingValue,
  })
  .strict();
export type VisitInput = z.infer<typeof visitSchema>;

export function utcDay(now: number) {
  const date = new Date(now);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString();
}
export function referrerHost(value?: string | null) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.hostname.slice(0, 253) : '';
  } catch {
    return '';
  }
}
export function readCookie(headers: Headers, name: string) {
  const value = (headers.get('cookie') ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  try {
    return value ? decodeURIComponent(value) : null;
  } catch {
    return null;
  }
}
export const reportQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  format: z.enum(['json', 'csv']).default('json'),
});
export function reportRange(input: z.infer<typeof reportQuerySchema>, now = Date.now()) {
  const until = input.to
    ? Date.parse(`${input.to}T00:00:00.000Z`) + 86_400_000
    : Date.parse(utcDay(now)) + 86_400_000;
  const since = input.from ? Date.parse(`${input.from}T00:00:00.000Z`) : until - 30 * 86_400_000;
  if (since >= until || until - since > retentionDays * 86_400_000) return null;
  return { since: new Date(since).toISOString(), until: new Date(until).toISOString() };
}
