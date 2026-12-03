import { ownerAccess } from '@/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ContestVotes = defineCollection({
  slug: 'contestVotes',
  labels: { singular: { ru: 'Голос', uk: 'Голос' }, plural: { ru: 'Голоса', uk: 'Голоси' } },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' } },
  access: {
    ...ownerAccess('user'),
    update: ({ req }) =>
      req.context.fanMutation === true && req.user ? { user: { equals: req.user.id } } : false,
  },
  indexes: [{ fields: ['contest', 'user'], unique: true }],
  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.rel('contest', ['Конкурс', 'Конкурс'], 'contests', {
      required: true,
      access: { update: () => false },
    }),
    f.rel('upload', ['Работа', 'Робота'], 'fanUploads', { required: true }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', {
      required: true,
      access: { update: () => false },
    }),
  ],
});
