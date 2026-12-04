import { APIError } from 'payload';

import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';
import { prepareBlurhash } from '@/modules/uploads/blurhash';
import { readLegacyFanMedia } from '@/modules/uploads/legacy-fan-media';
import { isValidPrivateUpload } from '@/modules/uploads/private';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { locales } from '../i18n/config';
import { localeCoverageField, updateLocaleCoverage } from '../modules/content/coverage';
import { staffOnly } from '../modules/identity/policies';
import { mediaMetadataSchema } from '../modules/uploads/metadata';
import { isValidImageUpload, supportedImageTypes } from '../modules/uploads/validation';

export const Media = defineCollection({
  slug: 'media',
  endpoints: [],
  labels: {
    singular: adminLabels((messages) => messages.media.singular),
    plural: adminLabels((messages) => messages.media.plural),
  },
  admin: {
    group: { ru: 'Медиа', uk: 'Медіа' },
    defaultColumns: ['filename', 'alt', 'availableLocales'],
    components: { edit: { beforeDocumentControls: ['/components/admin/CopyRuToUk#CopyRuToUk'] } },
  },
  access: { read: readLegacyFanMedia, create: staffOnly, update: staffOnly, delete: staffOnly },
  fields: [
    f.rel('uploadedBy', ['Загрузил участник', 'Завантажив учасник'], 'users', {
      access: { create: () => false, update: () => false },
    }),
    f.textarea('caption', ['Подпись', 'Підпис'], { localized: true, maxLength: 2000 }),
    f.text('blurhash', ['Размытое превью', 'Розмите прев’ю'], { admin: { readOnly: true } }),
    {
      name: 'language',
      type: 'select',
      index: true,
      label: adminLabels((messages) => messages.media.language),
      options: [
        ...locales.map((locale) => ({
          value: locale,
          label:
            locale === 'ru'
              ? { ru: 'Русский', uk: 'Російська' }
              : { ru: 'Украинский', uk: 'Українська' },
        })),
        { value: 'other', label: adminLabels((messages) => messages.media.otherLanguage) },
      ],
    },
    localeCoverageField(adminLabels((messages) => messages.localization.availableLocales)),
    {
      name: 'alt',
      type: 'text',
      localized: true,
      required: true,
      label: adminLabels((messages) => messages.media.alt),
    },
  ],
  upload: {
    mimeTypes: [...supportedImageTypes, 'video/mp4', 'video/webm'],
    crop: false,
    focalPoint: true,
    imageSizes: [
      {
        name: 'avatar512',
        width: 512,
        height: 512,
        fit: 'cover',
        formatOptions: { format: 'webp' },
      },
      {
        name: 'avatar128',
        width: 128,
        height: 128,
        fit: 'cover',
        formatOptions: { format: 'webp' },
      },
      { name: 'card', width: 960, height: 1200, fit: 'inside', withoutEnlargement: true },
      { name: 'hero', width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true },
      { name: 'thumbnail', width: 480, height: 480, fit: 'inside', withoutEnlargement: true },
    ],
  },
  hooks: {
    beforeChange: [updateLocaleCoverage, prepareBlurhash],
    beforeValidate: [
      ({ data, req }) => {
        const result = mediaMetadataSchema.safeParse(data ?? {});
        const messages = getAdminMessages(req.i18n.language);
        if (!result.success) throw new APIError(messages.media.invalid, 400);
        return result.data;
      },
    ],
    beforeOperation: [
      ({ args, operation, req }) => {
        const messages = getAdminMessages(req.i18n.language);
        if (
          ['create', 'update', 'updateByID'].includes(operation) &&
          req.file &&
          !(
            isValidImageUpload(req.file) ||
            (['video/mp4', 'video/webm'].includes(req.file.mimetype) &&
              isValidPrivateUpload(req.file))
          )
        ) {
          throw new APIError(messages.media.invalid, 400);
        }
        return args;
      },
    ],
  },
});
