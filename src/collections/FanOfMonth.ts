import { editorAccess } from '@/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const FanOfMonth = defineCollection({
  slug: 'fanOfMonth',
  labels: {
    singular: { ru: 'Фанат месяца', uk: 'Шанувальник місяця' },
    plural: { ru: 'Фанаты месяца', uk: 'Шанувальники місяця' },
  },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' } },
  access: editorAccess,

  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.text('month', ['Месяц', 'Місяць'], {
      required: true,
      unique: true,
      minLength: 7,
      maxLength: 7,
    }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.textarea('note', ['Слова от команды', 'Слова від команди'], { localized: true }),
  ],
});
