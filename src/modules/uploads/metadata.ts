import { z } from 'zod';

import { locales } from '../../i18n/config';
import { contentLanguageSchema } from '../community/language';

const description = z.string().trim().min(1).max(2000);

export const mediaMetadataSchema = z
  .object({
    language: contentLanguageSchema.nullish(),
    caption: z
      .union([
        z.string().trim().max(2000),
        z.partialRecord(z.enum(locales), z.string().trim().max(2000)),
      ])
      .nullish(),
    alt: z.union([description, z.partialRecord(z.enum(locales), description)]).optional(),
  })
  .passthrough();
