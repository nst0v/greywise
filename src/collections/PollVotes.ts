import { deny, isOwner, ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const PollVotes = defineCollection({
  slug: 'pollVotes',
  labels: {
    singular: { ru: 'Голос в опросе', uk: 'Голос в опитуванні' },
    plural: { ru: 'Голоса в опросах', uk: 'Голоси в опитуваннях' },
  },
  admin: { hidden: true, group: { ru: 'Блог', uk: 'Блог' } },
  access: {
    read: ownerAccess('user').read,
    create: ({ req, data }) => req.context.pollMutation === true && isOwner(req.user, data?.user),
    update: ({ req }) =>
      req.context.pollMutation === true && req.user ? { user: { equals: req.user.id } } : false,
    delete: deny,
  },
  indexes: [{ fields: ['poll', 'user'], unique: true }, { fields: ['poll', 'optionId'] }],
  fields: [
    f.rel('poll', ['Опрос', 'Опитування'], 'polls', {
      required: true,
      access: { update: () => false },
    }),
    f.rel('user', ['Участник', 'Учасник'], 'users', {
      required: true,
      access: { update: () => false },
    }),
    f.text('optionId', ['Вариант', 'Варіант'], { required: true, maxLength: 64 }),
  ],
});
