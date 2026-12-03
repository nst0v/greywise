import { isStaff, staffOnly } from '@/access';
import { emitChange, emitDelete } from '@/lib/events';

import { preserveCounters, protectCounters } from './counters';
import { f } from './fields';
import { prepareSlug } from './slugs';
import { validateWrite } from './validation';

import type { CollectionConfig, Field } from 'payload';

function indexFields(fields: Field[]): Field[] {
  return fields.map((field) => {
    if ('fields' in field) return { ...field, fields: indexFields(field.fields) };
    if (
      'name' in field &&
      ['text', 'email', 'number', 'date', 'checkbox', 'select', 'relationship', 'upload'].includes(
        field.type,
      )
    )
      return { ...field, index: true } as Field;
    return field;
  });
}
export function defineCollection({
  content = false,
  ...config
}: CollectionConfig & { content?: boolean }): CollectionConfig {
  const fields = indexFields([
    ...config.fields.map((field) =>
      content && field.type === 'select' && field.name === 'status'
        ? {
            ...field,
            enumName: ({ tableName }: { tableName?: string }) =>
              `${tableName ?? config.slug}_business_status`,
          }
        : field,
    ),
    ...(content && !config.fields.some((field) => 'name' in field && field.name === 'publishedAt')
      ? [f.date('publishedAt', ['Опубликовано', 'Опубліковано'])]
      : []),
    ...(content && !config.fields.some((field) => 'name' in field && field.name === 'minLevel')
      ? [f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], { min: 0, defaultValue: 0 })]
      : []),
  ]);
  const hasSlug = fields.some(
    (field) => 'name' in field && field.name === 'slug' && 'localized' in field && field.localized,
  );
  return {
    endpoints: false,
    timestamps: true,
    ...config,
    fields,
    access: {
      admin: ({ req }) => isStaff(req.user),
      ...config.access,
      ...(content ? { readVersions: staffOnly } : {}),
    },
    ...(content ? { versions: { maxPerDoc: 25, drafts: { schedulePublish: true } } } : {}),
    hooks: {
      ...config.hooks,
      beforeValidate: [
        ...(hasSlug ? [prepareSlug] : []),
        validateWrite(fields),
        protectCounters(fields),
        ...(config.hooks?.beforeValidate ?? []),
      ],
      beforeChange: [preserveCounters(fields), ...(config.hooks?.beforeChange ?? [])],
      afterChange: [...(config.hooks?.afterChange ?? []), emitChange],
      afterDelete: [...(config.hooks?.afterDelete ?? []), emitDelete],
    },
  };
}
