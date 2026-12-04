import { isStaff, staffOnly } from '@/access';
import { env } from '@/lib/env';
import { emitChange, emitDelete } from '@/lib/events';
import { auditImpersonatedChange, auditImpersonatedDelete } from '@/modules/admin-safety/audit';
import { canSeeAdminCollection } from '@/modules/admin-safety/navigation';
import { invalidatePublishedContent, invalidateDeletedContent } from '@/modules/content/cache';
import { enforceBilingualPublication } from '@/modules/content/editorial-policy';
import { demoField, protectDemoMarker } from '@/modules/demo/marker';
import { withTextChecks } from '@/modules/text-audit/admin-fields';
import { enforceTextPublication } from '@/modules/text-audit/admin-policy';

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
  const fields = withTextChecks(
    indexFields([
      demoField,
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
      ...(content
        ? [
            f.checkbox('singleLanguage', ['Материал на одном языке', 'Матеріал однією мовою'], {
              defaultValue: false,
            }),
          ]
        : []),
    ]),
  );
  const hasSlug = fields.some(
    (field) => 'name' in field && field.name === 'slug' && 'localized' in field && field.localized,
  );
  const localized = fields.some((field) => 'localized' in field && field.localized);
  const originalHidden = config.admin?.hidden;
  const admin: NonNullable<CollectionConfig['admin']> = {
    ...config.admin,
    hidden: (args) =>
      !canSeeAdminCollection(args.user, config.slug) ||
      (typeof originalHidden === 'function' ? originalHidden(args) : originalHidden === true),
    listSearchableFields:
      config.admin?.listSearchableFields ??
      fields.flatMap((field) => ('name' in field && field.type === 'text' ? [field.name] : [])),
    ...(localized
      ? {
          components: {
            ...config.admin?.components,
            edit: {
              ...config.admin?.components?.edit,
              beforeDocumentControls: [
                '/components/admin/EditorLocaleTabs#EditorLocaleTabs',
                ...(config.admin?.components?.edit?.beforeDocumentControls ?? []),
              ],
            },
          },
        }
      : {}),
  };
  return {
    endpoints: content ? [] : false,
    timestamps: true,
    ...config,
    admin,
    ...(content ? { trash: true } : {}),
    ...(content &&
    [
      'pages',
      'posts',
      'courses',
      'albums',
      'tracks',
      'videos',
      'events',
      'news',
      'galleryAlbums',
      'galleryItems',
    ].includes(config.slug)
      ? {
          admin: {
            ...admin,
            livePreview: {
              breakpoints: [
                { label: '390 px', name: 'mobile', width: 390, height: 844 },
                { label: '1280 px', name: 'desktop', width: 1280, height: 900 },
              ],
              url: ({ data, locale }) =>
                `${env.NEXT_PUBLIC_SITE_URL}/api/content/preview?collection=${config.slug}&id=${String(data.id)}&locale=${locale.code}`,
            },
          },
        }
      : {}),
    fields,
    access: {
      admin: ({ req }) => isStaff(req.user),
      ...config.access,
      ...(content ? { readVersions: staffOnly } : {}),
    },
    ...(content
      ? {
          versions: {
            maxPerDoc: 25,
            drafts: { schedulePublish: true, autosave: { interval: 1500 } },
          },
        }
      : {}),
    hooks: {
      ...config.hooks,
      beforeValidate: [
        protectDemoMarker,
        ...(hasSlug ? [prepareSlug] : []),
        validateWrite(fields),
        protectCounters(fields),
        ...(config.hooks?.beforeValidate ?? []),
      ],
      beforeChange: [
        preserveCounters(fields),
        ...(config.hooks?.beforeChange ?? []),
        ...(content ? [enforceBilingualPublication] : []),
        enforceTextPublication(fields),
      ],
      afterChange: [
        ...(config.hooks?.afterChange ?? []),
        emitChange,
        auditImpersonatedChange,
        ...(content ? [invalidatePublishedContent] : []),
      ],
      afterDelete: [
        ...(config.hooks?.afterDelete ?? []),
        emitDelete,
        auditImpersonatedDelete,
        ...(content ? [invalidateDeletedContent] : []),
      ],
    },
  };
}
