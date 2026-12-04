import { adminOnly, deny } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const AuthAuditLogs = defineCollection({
  slug: 'authAuditLogs',
  endpoints: [],
  labels: {
    singular: { ru: 'Событие безопасности', uk: 'Подія безпеки' },
    plural: { ru: 'Журнал безопасности', uk: 'Журнал безпеки' },
  },
  admin: {
    group: { ru: 'Безопасность', uk: 'Безпека' },
    defaultColumns: ['createdAt', 'user', 'action'],
    listSearchableFields: ['action'],
  },
  access: { create: deny, read: adminOnly, update: deny, delete: deny },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users'),
    f.text('action', ['Действие', 'Дія'], { required: true, maxLength: 80 }),
    f.json('details', ['Подробности', 'Подробиці']),
  ],
});
