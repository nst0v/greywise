import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';
import { isLocale, locales } from '@/i18n/config';

import type { CollectionBeforeChangeHook, Field } from 'payload';

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const filled = (value: unknown): boolean => {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(filled);
  if (value && typeof value === 'object') {
    const node = record(value);
    if ('root' in node) return filled(record(node.root).children);
    if ('children' in node) return filled(node.children);
    if ('text' in node) return filled(node.text);
    if ('type' in node && node.type === 'block') return true;
    return Object.values(node).some(filled);
  }
  return typeof value === 'number';
};

export function missingLocalizedFields(
  fields: Field[],
  source: Record<string, unknown>,
  target: Record<string, unknown>,
  inherited = false,
  prefix = '',
): string[] {
  return fields.flatMap((field): string[] => {
    if (!('name' in field))
      return 'fields' in field
        ? missingLocalizedFields(field.fields, source, target, inherited, prefix)
        : [];
    const path = `${prefix}${field.name}`;
    const left = source[field.name];
    const right = target[field.name];
    const localized = inherited || ('localized' in field && field.localized === true);
    if (['text', 'textarea', 'richText'].includes(field.type))
      return localized && filled(left) && !filled(right) ? [path] : [];
    if (field.type === 'group')
      return missingLocalizedFields(
        field.fields,
        record(left),
        record(right),
        localized,
        `${path}.`,
      );
    if (field.type === 'array' && Array.isArray(left)) {
      const rows = Array.isArray(right) ? right : [];
      return left.flatMap((row: unknown, index) =>
        missingLocalizedFields(
          field.fields,
          record(row),
          record(rows[index]),
          localized,
          `${path}.${index}.`,
        ),
      );
    }
    if (field.type === 'blocks' && Array.isArray(left)) {
      const rows = Array.isArray(right) ? right : [];
      return left.flatMap((row: unknown, index) => {
        const block = record(row);
        const definition = field.blocks?.find(
          (candidate) => 'slug' in candidate && candidate.slug === block.blockType,
        );
        return definition && 'fields' in definition
          ? missingLocalizedFields(
              definition.fields,
              block,
              record(rows[index]),
              localized,
              `${path}.${index}.`,
            )
          : [];
      });
    }
    return [];
  });
}

export const enforceBilingualPublication: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  collection,
  req,
}) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  if (
    Boolean(values.deletedAt) ||
    values._status !== 'published' ||
    values.singleLanguage === true ||
    !req.locale ||
    !isLocale(req.locale)
  )
    return data;
  const locale = req.locale;
  const siblings = await Promise.all(
    locales
      .filter((other) => other !== locale)
      .map(async (other) =>
        originalDoc?.id
          ? req.payload.findByID({
              collection: collection.slug,
              id: originalDoc.id,
              req: { ...req, locale: other },
              overrideAccess: true,
              trash: true,
              draft: true,
              locale: other,
              fallbackLocale: false,
              depth: 0,
            })
          : {},
      ),
  );
  if (
    siblings.some(
      (sibling) => missingLocalizedFields(collection.fields, values, record(sibling)).length > 0,
    )
  ) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.missingTranslation, 400);
  }
  return data;
};
