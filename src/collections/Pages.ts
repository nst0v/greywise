import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { APIError, type CollectionConfig, type TextFieldSingleValidation } from 'payload';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { localeCoverageField, updateLocaleCoverage } from '../modules/content/coverage';
import { pageWriteSchema } from '../modules/content/validation';
import { hasStaffRole, staffOnly } from '../modules/identity/policies';

const validateLocalizedSlug: TextFieldSingleValidation = async (value, { id, req }) => {
  const messages = getAdminMessages(req.i18n.language);
  if (!value || typeof value !== 'string') return messages.pages.invalid;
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
  return existing.totalDocs === 0 || messages.pages.duplicateSlug;
};

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: adminLabels((messages) => messages.pages.singular),
    plural: adminLabels((messages) => messages.pages.plural),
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
        const messages = getAdminMessages(req.i18n.language);
        if (!parsed.success) throw new APIError(messages.pages.invalid, 400);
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
      label: adminLabels((messages) => messages.pages.title),
    },
    {
      name: 'slug',
      type: 'text',
      localized: true,
      required: true,
      unique: true,
      index: true,
      label: adminLabels((messages) => messages.pages.slug),
      validate: validateLocalizedSlug,
    },
    {
      name: 'body',
      type: 'richText',
      localized: true,
      required: true,
      editor: lexicalEditor(),
      label: adminLabels((messages) => messages.pages.body),
    },
    {
      name: 'seoTitle',
      type: 'text',
      localized: true,
      label: adminLabels((messages) => messages.pages.seoTitle),
    },
    {
      name: 'seoDescription',
      type: 'textarea',
      localized: true,
      label: adminLabels((messages) => messages.pages.seoDescription),
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      index: true,
      label: adminLabels((messages) => messages.pages.status),
      options: [
        { value: 'draft', label: adminLabels((messages) => messages.pages.draft) },
        { value: 'published', label: adminLabels((messages) => messages.pages.published) },
      ],
    },
    localeCoverageField(adminLabels((messages) => messages.localization.availableLocales)),
  ],
};
