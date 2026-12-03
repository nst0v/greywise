import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';
import { slugSchema } from '@/modules/content/validation';

import type { Locale } from '@/i18n/config';
import type { CollectionBeforeValidateHook } from 'payload';

const alphabet: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ґ: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'i',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};
const ukrainianAlphabet = { ...alphabet, г: 'h', и: 'y' };

export function transliterateSlug(title: string, locale: Locale = 'ru'): string {
  const letters: Record<string, string> = locale === 'uk' ? ukrainianAlphabet : alphabet;
  return [...title.normalize('NFKC').toLowerCase()]
    .map((char) => letters[char] ?? char)
    .join('')
    .replace(/['’ʼ]/gu, '')
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '')
    .slice(0, 160)
    .replace(/-$/u, '');
}
export const prepareSlug: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
  collection,
}) => {
  if (!data) return data;
  const activeLocale = req.locale === 'uk' ? 'uk' : 'ru';
  const value = (input: unknown) =>
    input && typeof input === 'object' ? Reflect.get(input, activeLocale) : input;
  const title: unknown = value(data.title);
  let slug: unknown = value(data.slug ?? originalDoc?.slug);
  if (!slug && typeof title === 'string') slug = transliterateSlug(title, activeLocale);
  if (typeof slug !== 'string' || !slug) return data;
  const valid = slugSchema.safeParse(slug);
  if (!valid.success) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.invalid, 400);
  }
  slug = valid.data;
  const existing = await req.payload.find({
    collection: collection.slug,
    req,
    locale: activeLocale,
    fallbackLocale: false,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: {
      and: [
        { slug: { equals: slug } },
        ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
      ],
    },
  });
  if (existing.totalDocs) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.duplicateSlug, 400);
  }
  return { ...data, slug };
};
