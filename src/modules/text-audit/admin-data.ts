import { z } from 'zod';

import { isLocale, locales } from '@/i18n/config';

import type { Locale } from '@/i18n/config';
import type { Field } from 'payload';

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export function mergeEditorialValues(
  original: Record<string, unknown> = {},
  incoming: Record<string, unknown> = {},
): Record<string, unknown> {
  const merged = { ...original };
  for (const [key, value] of Object.entries(incoming)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
    if (value === undefined) continue;
    merged[key] =
      value && typeof value === 'object' && !Array.isArray(value)
        ? mergeEditorialValues(record(original[key]), record(value))
        : value;
  }
  return merged;
}

/** Read Lexical prose without counting node IDs, link destinations or formatting metadata. */
export function textFromValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textFromValue).filter(Boolean).join('\n');
  const node = record(value);
  if ('root' in node) return textFromValue(node.root);
  if ('text' in node && typeof node.text === 'string') return node.text;
  if ('children' in node) return textFromValue(node.children);
  if ('fields' in node)
    return Object.entries(record(node.fields))
      .filter(([key]) => !/^(?:id|blockType|blockName|url|.*Id|.*Path)$/u.test(key))
      .map(([, entry]) => textFromValue(entry))
      .filter(Boolean)
      .join('\n');
  return '';
}

export type EditorialText = { path: string; text: string; locale: Locale };

export function isTechnicalTextPath(path: string): boolean {
  return /(?:^|\.)(?:id|slug|url|key|localizedTarget|blockType|blockName|[\w]*(?:Id|Url|Path))$/u.test(
    path,
  );
}

export function localizedTexts(
  fields: Field[],
  data: unknown,
  locale: Locale,
  inherited = false,
  prefix = '',
): EditorialText[] {
  const values = record(data);
  return fields.flatMap((field): EditorialText[] => {
    if (field.type === 'tabs')
      return field.tabs.flatMap((tab) =>
        localizedTexts(
          tab.fields,
          'name' in tab ? values[tab.name] : values,
          locale,
          inherited || ('localized' in tab && tab.localized === true),
          'name' in tab ? `${prefix}${tab.name}.` : prefix,
        ),
      );
    if (!('name' in field))
      return 'fields' in field
        ? localizedTexts(field.fields, values, locale, inherited, prefix)
        : [];
    const path = `${prefix}${field.name}`;
    if (isTechnicalTextPath(path)) return [];
    const localized = inherited || ('localized' in field && field.localized === true);
    const value = values[field.name];
    const object = record(value);
    if (localized && locales.some((language) => Object.hasOwn(object, language)))
      return locales.flatMap((language) =>
        localizedTexts([field], { [field.name]: object[language] }, language, inherited, prefix),
      );
    if (localized && ['text', 'textarea', 'richText'].includes(field.type)) {
      const text = textFromValue(value);
      return text ? [{ path, text, locale }] : [];
    }
    if (field.type === 'group')
      return localizedTexts(field.fields, value, locale, localized, `${path}.`);
    if (field.type === 'array' && Array.isArray(value))
      return value.flatMap((row: unknown, index) =>
        localizedTexts(field.fields, row, locale, localized, `${path}.${index}.`),
      );
    if (field.type === 'blocks' && Array.isArray(value))
      return value.flatMap((row: unknown, index) => {
        const block = record(row);
        const definition = field.blocks.find(
          (candidate) => typeof candidate !== 'string' && candidate.slug === block.blockType,
        );
        return definition && typeof definition !== 'string'
          ? localizedTexts(definition.fields, row, locale, localized, `${path}.${index}.`)
          : [];
      });
    return [];
  });
}

const intentionalSchema = z.object({
  text: z.string(),
  reasons: z.record(z.string(), z.string().trim().min(1).max(500)),
});

export function intentionalReasons(value: unknown, text: string): Record<string, string> {
  const parsed = intentionalSchema.safeParse(value);
  return parsed.success && parsed.data.text === text ? parsed.data.reasons : {};
}

export function textCheckLocale(value: unknown): Locale {
  return typeof value === 'string' && isLocale(value) ? value : 'ru';
}
