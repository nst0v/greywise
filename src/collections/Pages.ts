import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { APIError, type CollectionConfig, type TextFieldSingleValidation } from 'payload';

import ru from '../../messages/ru/admin-lite.json';
import uk from '../../messages/uk/admin-lite.json';
import { localeCoverageField, updateLocaleCoverage } from '../modules/content/coverage';
import { pageWriteSchema } from '../modules/content/validation';
import { hasStaffRole, staffOnly } from '../modules/identity/policies';

const validateLocalizedSlug: TextFieldSingleValidation = async (value, { id, req }) => {
  if (!value || typeof value !== 'string')
    return req.locale === 'uk' ? uk.pages.invalid : ru.pages.invalid;
  const existing = await req.payload.find({
    collection: 'pages',
    locale: req.locale,
    fallbackLocale: false,
    overrideAccess: false,
    user: req.user,
    req,
    depth: 0,
    limit: 1,
    where: { and: [{ slug: { equals: value } }, ...(id ? [{ id: { not_equals: id } }] : [])] },
  });
  return (
    existing.totalDocs === 0 ||
    (req.locale === 'uk' ? uk.pages.duplicateSlug : ru.pages.duplicateSlug)
  );
};

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: { ru: ru.pages.singular, uk: uk.pages.singular },
    plural: { ru: ru.pages.plural, uk: uk.pages.plural },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status', 'availableLocales'],
    components: { edit: { beforeDocumentControls: ['/components/admin/CopyRuToUk#CopyRuToUk'] } },
  },
  access: {
    read: ({ req }) => hasStaffRole(req.user) || { status: { equals: 'published' } },
    create: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const parsed = pageWriteSchema.safeParse(data ?? {});
        if (!parsed.success)
          throw new APIError(req.locale === 'uk' ? uk.pages.invalid : ru.pages.invalid, 400);
        return parsed.data;
      },
    ],
    beforeChange: [updateLocaleCoverage],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: { ru: ru.pages.title, uk: uk.pages.title },
    },
    {
      name: 'slug',
      type: 'text',
      localized: true,
      required: true,
      unique: true,
      index: true,
      label: { ru: ru.pages.slug, uk: uk.pages.slug },
      validate: validateLocalizedSlug,
    },
    {
      name: 'body',
      type: 'richText',
      localized: true,
      required: true,
      editor: lexicalEditor(),
      label: { ru: ru.pages.body, uk: uk.pages.body },
    },
    {
      name: 'seoTitle',
      type: 'text',
      localized: true,
      label: { ru: ru.pages.seoTitle, uk: uk.pages.seoTitle },
    },
    {
      name: 'seoDescription',
      type: 'textarea',
      localized: true,
      label: { ru: ru.pages.seoDescription, uk: uk.pages.seoDescription },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      index: true,
      label: { ru: ru.pages.status, uk: uk.pages.status },
      options: [
        { value: 'draft', label: { ru: ru.pages.draft, uk: uk.pages.draft } },
        { value: 'published', label: { ru: ru.pages.published, uk: uk.pages.published } },
      ],
    },
    localeCoverageField({
      ru: ru.localization.availableLocales,
      uk: uk.localization.availableLocales,
    }),
  ],
};
