import { APIError, type CollectionConfig } from 'payload';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { localeConfig, locales } from '../i18n/config';
import { localeCoverageField, updateLocaleCoverage } from '../modules/content/coverage';
import { staffOnly } from '../modules/identity/policies';
import { mediaMetadataSchema } from '../modules/uploads/metadata';
import { isValidImageUpload, supportedImageTypes } from '../modules/uploads/validation';

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: adminLabels((messages) => messages.media.singular),
    plural: adminLabels((messages) => messages.media.plural),
  },
  admin: {
    defaultColumns: ['filename', 'alt', 'availableLocales'],
    components: { edit: { beforeDocumentControls: ['/components/admin/CopyRuToUk#CopyRuToUk'] } },
  },
  access: { read: () => true, create: staffOnly, update: staffOnly, delete: staffOnly },
  fields: [
    {
      name: 'language',
      type: 'select',
      index: true,
      label: adminLabels((messages) => messages.media.language),
      options: [
        ...locales.map((locale) => ({ value: locale, label: localeConfig[locale].name })),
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
    mimeTypes: [...supportedImageTypes],
    crop: false,
    focalPoint: false,
    imageSizes: [
      { name: 'thumbnail', width: 480, height: 480, fit: 'inside', withoutEnlargement: true },
    ],
  },
  hooks: {
    beforeChange: [updateLocaleCoverage],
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
          (operation === 'create' || operation === 'update') &&
          req.file &&
          !isValidImageUpload(req.file)
        ) {
          throw new APIError(messages.media.invalid, 400);
        }
        return args;
      },
    ],
  },
};
