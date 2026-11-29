import { z } from 'zod';

import { locales, type Locale } from '@/i18n/config';

export const contentLanguageSchema = z.enum([...locales, 'other']);
export type ContentLanguage = z.infer<typeof contentLanguageSchema>;
export const languageFilterSchema = z.object({ onlyMyLanguage: z.boolean().default(false) });

export function contentLanguageFilter(locale: Locale, onlyMyLanguage = false) {
  return onlyMyLanguage ? { language: { equals: locale } } : {};
}

export function prepareUserContent(input: unknown) {
  const schema = z.object({
    text: z.string().min(1).max(20_000),
    language: contentLanguageSchema.optional(),
  });
  return schema.safeParse(input);
}
