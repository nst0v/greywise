import { APIError, type CollectionConfig } from 'payload';

import ru from '../../messages/admin/ru.json';
import uk from '../../messages/admin/uk.json';
import { staffOnly } from '../modules/identity/policies';
import { mediaMetadataSchema } from '../modules/uploads/metadata';
import { isValidImageUpload, supportedImageTypes } from '../modules/uploads/validation';

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: { ru: ru.media.singular, uk: uk.media.singular },
    plural: { ru: ru.media.plural, uk: uk.media.plural },
  },
  access: { read: () => true, create: staffOnly, update: staffOnly, delete: staffOnly },
  fields: [
    {
      name: 'alt',
      type: 'text',
      localized: true,
      required: true,
      label: { ru: ru.media.alt, uk: uk.media.alt },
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
    beforeValidate: [
      ({ data, req }) => {
        const result = mediaMetadataSchema.safeParse(data ?? {});
        if (!result.success)
          throw new APIError(req.locale === 'uk' ? uk.media.invalid : ru.media.invalid, 400);
        return result.data;
      },
    ],
    beforeOperation: [
      ({ args, operation, req }) => {
        if (
          (operation === 'create' || operation === 'update') &&
          req.file &&
          !isValidImageUpload(req.file)
        ) {
          throw new APIError(req.locale === 'uk' ? uk.media.invalid : ru.media.invalid, 400);
        }
        return args;
      },
    ],
  },
};
