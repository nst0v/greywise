import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Mentions = defineCollection({
  slug: 'mentions',
  labels: {
    singular: { ru: 'Упоминание', uk: 'Згадка' },
    plural: { ru: 'Упоминания', uk: 'Згадки' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: ownerAccess('mentionedUser'),
  indexes: [{ fields: ['post', 'mentionedUser'], unique: true }],
  fields: [
    f.rel('post', ['Ответ', 'Відповідь'], 'posts_forum', { required: true }),
    f.rel('mentionedUser', ['Кого упомянули', 'Кого згадали'], 'users', { required: true }),
  ],
});
