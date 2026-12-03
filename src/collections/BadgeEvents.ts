import { adminAccess, ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const BadgeEvents = defineCollection({
  slug: 'badgeEvents',
  labels: {
    singular: { ru: 'Событие наград', uk: 'Подія відзнак' },
    plural: { ru: 'События наград', uk: 'Події відзнак' },
  },
  admin: { group: { ru: 'Значки и опыт', uk: 'Відзнаки й досвід' }, hidden: true },
  access: {
    ...adminAccess,
    read: ownerAccess('user').read,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  indexes: [
    { fields: ['user', 'type', 'occurredAt'] },
    { fields: ['subjectCollection', 'subjectId'] },
  ],
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.text('key', ['Ключ события', 'Ключ події'], { required: true, unique: true }),
    f.text('type', ['Тип события', 'Тип події'], { required: true }),
    f.text('subjectCollection', ['Источник', 'Джерело'], { required: true }),
    f.text('subjectId', ['Запись источника', 'Запис джерела'], { required: true }),
    f.date('occurredAt', ['Время события', 'Час події'], { required: true }),
    f.date('revokedAt', ['Отозвано', 'Відкликано']),
    f.json('data', ['Данные', 'Дані']),
  ],
});
