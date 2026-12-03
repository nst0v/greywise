import { contentAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Faqs = defineCollection({
  slug: 'faqs',
  labels: {
    singular: { ru: 'Вопрос', uk: 'Запитання' },
    plural: { ru: 'Вопросы и ответы', uk: 'Запитання та відповіді' },
  },
  admin: { group: { ru: 'Журнал', uk: 'Журнал' }, useAsTitle: 'id' },
  access: contentAccess,
  content: true,
  fields: [
    f.text('question', ['Вопрос', 'Запитання'], { localized: true, required: true }),
    f.rich('answer', ['Ответ', 'Відповідь'], { localized: true, required: true }),
    f.text('group', ['Группа', 'Група'], { required: true }),
    f.number('sort', ['Порядок', 'Порядок'], { defaultValue: 0 }),
  ],
});
