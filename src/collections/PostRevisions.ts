import { isStaff, staffAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const PostRevisions = defineCollection({
  slug: 'postRevisions',
  labels: {
    singular: { ru: 'Редакция ответа', uk: 'Редакція відповіді' },
    plural: { ru: 'Редакции ответов', uk: 'Редакції відповідей' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: {
    ...staffAccess,
    create: ({ req }) =>
      isStaff(req.user) || (Boolean(req.user) && req.context.forumMutation === true),
    update: () => false,
    delete: () => false,
  },

  fields: [
    f.rel('post', ['Ответ', 'Відповідь'], 'posts_forum'),
    f.rel('thread', ['Тема', 'Тема'], 'threads'),
    f.textarea('markdown', ['Прежний исходный текст', 'Попередній початковий текст'], {
      maxLength: 5000,
    }),
    f.rich('body', ['Прежний текст', 'Попередній текст'], { required: true }),
  ],
});
