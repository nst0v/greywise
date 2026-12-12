import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { APIError, type TextFieldSingleValidation } from 'payload';

import { contentAccess } from '@/access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { portalBlocks } from '@/modules/schema/blocks';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { localeCoverageField, updateLocaleCoverage } from '../modules/content/coverage';
import { preparePagePublication, syncPagePublication } from '../modules/content/publication';
import { pageWriteSchema } from '../modules/content/validation';
import { staffOnly } from '../modules/identity/policies';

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

export const Pages = defineCollection({
  content: true,
  slug: 'pages',
  endpoints: [],
  labels: {
    singular: adminLabels((messages) => messages.pages.singular),
    plural: adminLabels((messages) => messages.pages.plural),
  },
  admin: {
    group: { ru: 'Журнал', uk: 'Журнал' },
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status', 'availableLocales'],
    components: { edit: { beforeDocumentControls: ['/components/admin/CopyRuToUk#CopyRuToUk'] } },
  },
  access: {
    read: contentAccess.read,
    readVersions: staffOnly,
    create: contentAccess.create,
    update: contentAccess.update,
    delete: contentAccess.delete,
  },
  hooks: {
    beforeOperation: [preparePagePublication],
    beforeValidate: [
      validateContentWrite,
      syncPagePublication,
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
    f.select('homePresentation', ['Вид главной', 'Вигляд головної'], ['feed', 'blocks'], {
      admin: { condition: (data) => data?.key === 'home' },
      options: [
        { value: 'feed', label: { ru: 'Лента блога', uk: 'Стрічка блогу' } },
        { value: 'blocks', label: { ru: 'Блоки страницы', uk: 'Блоки сторінки' } },
      ],
    }),
    f.text('documentVersion', ['Версия документа', 'Версія документа'], { maxLength: 80 }),
    f.checkbox('lawyerReviewRequired', ['Нужна проверка юриста', 'Потрібна перевірка юриста'], {
      defaultValue: true,
    }),
    f.text('key', ['Ключ страницы', 'Ключ сторінки'], {
      admin: {
        description: {
          ru: 'Главная страница и рассказ об артисте уже имеют свои адреса. Для других страниц задай адрес ниже.',
          uk: 'Головна сторінка й розповідь про артиста вже мають адреси. Для решти сторінок задай адресу нижче.',
        },
      },
      unique: true,
      defaultValue: () => crypto.randomUUID(),
    }),
    {
      name: 'layout',
      type: 'blocks',
      label: { ru: 'Блоки страницы', uk: 'Блоки сторінки' },
      localized: true,
      blocks: portalBlocks,
    },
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
});
