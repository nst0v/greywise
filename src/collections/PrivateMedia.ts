import { APIError } from 'payload';

import { editorAccess, isEditor, isOwner } from '@/access';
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
  access: {
    ...editorAccess,
    create: ({ req }) =>
      isEditor(req.user) || (Boolean(req.user) && req.context.forumMutation === true),
    read: ({ req }) =>
      isEditor(req.user) ||
      (req.user && req.context.forumMutation === true ? { owner: { equals: req.user.id } } : false),
  },
  upload: {
    mimeTypes: [...privateMimeTypes],
    disableLocalStorage: true,
    staticDir: 'private-media',
  },
  fields: [
    f.rel('owner', ['Владелец', 'Власник'], 'users', {
      access: {
        create: ({ req, data }) =>
          isEditor(req.user) ||
          (req.context.forumMutation === true && isOwner(req.user, data?.owner)),
        update: () => false,
      },
    }),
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
