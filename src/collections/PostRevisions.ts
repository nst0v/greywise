import { staffAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const PostRevisions = defineCollection({
  slug: 'postRevisions',
  labels: {
    singular: { ru: 'Редакция ответа', uk: 'Редакція відповіді' },
    plural: { ru: 'Редакции ответов', uk: 'Редакції відповідей' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: { ...staffAccess, update: () => false, delete: () => false },

  fields: [
    f.rel('post', ['Ответ', 'Відповідь'], 'posts_forum', { required: true }),
    f.rich('body', ['Прежний текст', 'Попередній текст'], { required: true }),
  ],
});
