import { z } from 'zod';

import { portal } from '@/config/portal';

import { analyticsPath } from './browser';

export { analyticsCookie, analyticsConsentCookie, analyticsPath, referrerHost } from './browser';

export const retentionDays = 90;
export const visitorTokenSchema = z.uuid();
export const shortLinkSlugSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/u);
const marketingValue = (allowed: readonly string[]) =>
  z
    .string()
    .trim()
    .max(120)
    .transform((value) => (allowed.includes(value) ? value : ''))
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
    path: pagePathSchema.transform(analyticsPath),
    locale: z.enum(['ru', 'uk']),
    referrer: z.string().max(2048).optional(),
    utmSource: marketingValue(portal.analytics.sources),
    utmMedium: marketingValue(portal.analytics.media),
    utmCampaign: marketingValue(portal.analytics.campaignIds),
  })
  .strict();
export type VisitInput = z.infer<typeof visitSchema>;

export function utcDay(now: number) {
  const date = new Date(now);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString();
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
