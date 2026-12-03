import { APIError } from 'payload';

import { editorAccess } from '@/access';
import { getAdminMessages } from '@/i18n/admin';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';
import { isValidPrivateUpload, privateMimeTypes } from '@/modules/uploads/private';

export const PrivateMedia = defineCollection({
  slug: 'privateMedia',
  endpoints: [],
  labels: {
    singular: { ru: 'Закрытый файл', uk: 'Закритий файл' },
    plural: { ru: 'Закрытые файлы', uk: 'Закриті файли' },
  },
  admin: { group: { ru: 'Медиа', uk: 'Медіа' }, useAsTitle: 'filename' },
  access: editorAccess,
  upload: {
    mimeTypes: [...privateMimeTypes],
    disableLocalStorage: true,
    staticDir: 'private-media',
  },
  fields: [
    f.text('alt', ['Описание', 'Опис'], { localized: true, required: true }),
    f.text('blurhash', ['Размытое превью', 'Розмите прев’ю']),
  ],
  hooks: {
    beforeOperation: [
      ({ args, operation, req }) => {
        if (
          ['create', 'update', 'updateByID'].includes(operation) &&
          req.file &&
          !isValidPrivateUpload(req.file)
        ) {
          const messages = getAdminMessages(req.i18n.language);
          throw new APIError(messages.schema.invalidPrivateFile, 400);
        }
        return args;
      },
    ],
  },
});
