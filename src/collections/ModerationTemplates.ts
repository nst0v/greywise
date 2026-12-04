import { staffAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ModerationTemplates = defineCollection({
  slug: 'moderationTemplates',
  endpoints: [],
  labels: {
    singular: { ru: 'Шаблон ответа', uk: 'Шаблон відповіді' },
    plural: { ru: 'Шаблоны ответов', uk: 'Шаблони відповідей' },
  },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' }, useAsTitle: 'title' },
  access: staffAccess,
  fields: [
    f.text('title', ['Название', 'Назва'], { localized: true, required: true, maxLength: 120 }),
    f.textarea('body', ['Ответ', 'Відповідь'], {
      localized: true,
      required: true,
      maxLength: 2000,
    }),
  ],
});
