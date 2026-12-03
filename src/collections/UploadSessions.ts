import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const UploadSessions = defineCollection({
  slug: 'uploadSessions',
  labels: {
    singular: { ru: 'Сессия загрузки', uk: 'Сеанс завантаження' },
    plural: { ru: 'Сессии загрузки', uk: 'Сеанси завантаження' },
  },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' }, hidden: true },
  access: {
    ...ownerAccess('owner'),
    create: ({ req, data }) => req.context.fanMutation === true && req.user?.id === data?.owner,
    update: ({ req }) =>
      req.context.fanMutation === true && req.user ? { owner: { equals: req.user.id } } : false,
    delete: ({ req }) =>
      req.context.fanMutation === true && req.user ? { owner: { equals: req.user.id } } : false,
  },
  fields: [
    f.rel('owner', ['Владелец', 'Власник'], 'users', {
      required: true,
      access: { update: () => false },
    }),
    f.text('key', ['Ключ файла', 'Ключ файлу'], { required: true, unique: true }),
    f.text('uploadId', ['Сессия хранилища', 'Сеанс сховища'], { required: true }),
    f.text('filename', ['Имя файла', 'Назва файлу'], { required: true }),
    f.text('mimeType', ['Тип файла', 'Тип файлу'], { required: true }),
    f.number('bytes', ['Размер в байтах', 'Розмір у байтах'], {
      required: true,
      min: 1,
      max: 104857600,
    }),
    f.checkbox('completed', ['Завершена', 'Завершено']),
    f.date('expiresAt', ['Истекает', 'Спливає'], { required: true }),
    f.rel('fanUpload', ['Работа фаната', 'Робота шанувальника'], 'fanUploads'),
  ],
});
