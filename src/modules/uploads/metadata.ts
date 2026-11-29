import { z } from 'zod';

const description = z.string().trim().min(1).max(2000);

export const mediaMetadataSchema = z
  .object({
    alt: z
      .union([description, z.object({ ru: description.optional(), uk: description.optional() })])
      .optional(),
  })
  .passthrough();
