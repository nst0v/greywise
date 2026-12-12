import { contentRead, editorAccess, isEditor } from '@/access';
import { prepareAnswer } from '@/modules/questions/publication';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const QuestionAnswers = defineCollection({
  slug: 'questionAnswers',
  labels: {
    singular: { ru: 'Ответ greywiese', uk: 'Відповідь greywiese' },
    plural: { ru: 'Ответы greywiese', uk: 'Відповіді greywiese' },
  },
  admin: {
    group: { ru: 'Блог', uk: 'Блог' },
    defaultColumns: ['question', 'body', 'publishedAt', '_status'],
  },
  content: true,
  access: {
    ...editorAccess,
    read: (args) =>
      isEditor(args.req.user) || (args.req.context.questionRead === true && contentRead(args)),
  },
  hooks: { beforeChange: [prepareAnswer] },
  fields: [
    f.rel('question', ['Вопрос', 'Запитання'], 'fanQuestions', {
      unique: true,
      required: true,
      access: { update: () => false },
    }),
    f.textarea('body', ['Ответ', 'Відповідь'], { localized: true, maxLength: 5000 }),
    f.rel('post', ['Запись в блоге', 'Допис у блозі'], 'posts'),
    f.rel('video', ['Видео', 'Відео'], 'videos'),
    f.rel('answeredBy', ['Кто ответил', 'Автор відповіді'], 'users', {
      access: { create: () => false, update: () => false },
      admin: { readOnly: true },
    }),
  ],
});
