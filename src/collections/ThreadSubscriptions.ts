import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ThreadSubscriptions = defineCollection({
  slug: 'threadSubscriptions',
  labels: {
    singular: { ru: 'Подписка на тему', uk: 'Стеження за темою' },
    plural: { ru: 'Подписки на темы', uk: 'Стеження за темами' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['thread', 'user'], unique: true }],
  fields: [
    f.rel('thread', ['Тема', 'Тема'], 'threads', { required: true }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
  ],
});
