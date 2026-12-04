import 'server-only';

import { APIError } from 'payload';

import { locales } from '@/i18n/config';

import { textCheckCopy } from './admin-copy';
import { localizedTexts, mergeEditorialValues, textCheckLocale } from './admin-data';
import { auditText, isLeftoverFinding } from './rules';

import type { Locale } from '@/i18n/config';
import type { CollectionBeforeChangeHook, Field, GlobalBeforeChangeHook } from 'payload';

export function leftoverPaths(fields: Field[], data: unknown, locale: Locale): string[] {
  return localizedTexts(fields, data, locale)
    .filter(({ text, locale: language }) => auditText(text, language).some(isLeftoverFinding))
    .map(({ path, locale: language }) => `${language}.${path}`);
}

function assertReady(fields: Field[], data: unknown, locale: Locale, language: Locale): void {
  const paths = leftoverPaths(fields, data, locale);
  if (paths.length)
    throw new APIError(`${textCheckCopy[language].blocked} ${paths.join(', ')}`, 400);
}

function isDraft(data: Record<string, unknown>): boolean {
  return Boolean(data.deletedAt) || (data._status ?? data.status) === 'draft';
}

export function enforceTextPublication(fields: Field[]): CollectionBeforeChangeHook {
  return async ({ data, originalDoc, collection, req }) => {
    const values = mergeEditorialValues(originalDoc, data);
    if (isDraft(values)) return data;
    const locale = textCheckLocale(req.locale);
    const language = textCheckLocale(req.i18n.language);
    assertReady(fields, values, locale, language);
    if (originalDoc?.id && collection.versions && req.locale !== 'all') {
      for (const other of locales.filter((candidate) => candidate !== locale)) {
        const sibling = await req.payload.findByID({
          collection: collection.slug,
          id: originalDoc.id,
          req: { ...req, locale: other },
          user: req.user,
          overrideAccess: !req.user,
          draft: true,
          trash: true,
          depth: 0,
          locale: other,
          fallbackLocale: false,
        });
        assertReady(fields, sibling, other, language);
      }
    }
    return data;
  };
}

export function enforceGlobalTextPublication(fields: Field[]): GlobalBeforeChangeHook {
  return ({ data, originalDoc, req }) => {
    const values = mergeEditorialValues(originalDoc, data);
    if (!isDraft(values))
      assertReady(fields, values, textCheckLocale(req.locale), textCheckLocale(req.i18n.language));
    return data;
  };
}
