import { editorAccess } from '@/access';
import { readForumCategories } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ForumCategories = defineCollection({
  slug: 'forumCategories',
  labels: {
    singular: { ru: 'Раздел форума', uk: 'Розділ форуму' },
    plural: { ru: 'Разделы форума', uk: 'Розділи форуму' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: { ...editorAccess, read: readForumCategories },
  content: true,
  fields: [
    f.checkbox('isHidden', ['Не показывать в списке разделов', 'Не показувати у списку розділів'], {
      defaultValue: false,
    }),
    f.slug(),
    f.title(),
    f.textarea('description', ['Описание', 'Опис'], { localized: true }),
    f.checkbox('isVipOnly', ['Только VIP', 'Лише VIP'], { defaultValue: false }),
    f.checkbox('isAdult', ['Только совершеннолетним', 'Лише повнолітнім'], { defaultValue: false }),
    f.number('sort', ['Порядок', 'Порядок'], { min: 0, defaultValue: 0 }),
    f.counter('threadsCount', ['Темы', 'Теми']),
    f.counter('postsCount', ['Ответы', 'Відповіді']),
  ],
});
