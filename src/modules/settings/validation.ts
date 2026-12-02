import { z } from 'zod';

import { locales } from '@/i18n/config';

const telegramUrl = z.union([
  z.literal(''),
  z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === 't.me' &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^\/[a-zA-Z0-9_]{5,32}$/u.test(url.pathname) &&
      !url.search &&
      !url.hash
    );
  }),
]);
const localized = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.partialRecord(z.enum(locales), schema.nullish())]);

export const siteSettingsWriteSchema = z
  .object({
    announcement: localized(z.string().trim().max(160)).nullish(),
    footerCredit: localized(z.string().trim().max(160)).nullish(),
    telegramUrl: localized(telegramUrl).nullish(),
  })
  .passthrough();
