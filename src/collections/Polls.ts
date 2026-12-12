import { contentAccess } from '@/access';
import { guardPollPublication } from '@/modules/polls/publication';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Polls = defineCollection({
  slug: 'polls',
  labels: {
    singular: { ru: 'Опрос', uk: 'Опитування' },
    plural: { ru: 'Опросы', uk: 'Опитування' },
  },
  admin: {
    group: { ru: 'Блог', uk: 'Блог' },
    useAsTitle: 'title',
    defaultColumns: ['title', 'endsAt', '_status'],
  },
  content: true,
  access: contentAccess,
  hooks: { beforeChange: [guardPollPublication] },
  fields: [
    f.title(),
    f.array(
      'options',
      ['Варианты ответа', 'Варіанти відповіді'],
      [
        f.text('label', ['Ответ', 'Відповідь'], {
          required: true,
          localized: true,
          maxLength: 100,
        }),
      ],
      {
        required: true,
        minRows: 2,
        maxRows: 8,
        admin: {
          description: {
            ru: 'После первого голоса варианты закрепляются. Проверь обе языковые версии.',
            uk: 'Щойно хтось проголосує, змінити варіанти вже не вдасться. Переглянь обидва переклади.',
          },
        },
      },
    ),
    f.date('endsAt', ['Голосовать до', 'Завершення опитування'], {
      required: true,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    }),
    f.rel('resultPost', ['Запись по итогам', 'Допис за підсумками'], 'posts', {
      admin: {
        description: {
          ru: 'Ссылка появится после завершения опроса.',
          uk: 'Коли голосування завершиться, читачі побачать посилання на допис.',
        },
      },
    }),
  ],
});
