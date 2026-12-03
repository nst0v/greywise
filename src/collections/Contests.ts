import { contentAccess } from '@/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, contestStatuses } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Contests = defineCollection({
  slug: 'contests',
  labels: {
    singular: { ru: 'Конкурс', uk: 'Конкурс' },
    plural: { ru: 'Конкурсы', uk: 'Конкурси' },
  },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' } },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.slug(),
    f.title(),
    f.rich('rules', ['Правила', 'Правила'], { localized: true, required: true }),
    f.textarea('prize', ['Приз', 'Приз'], { localized: true }),
    f.date('startsAt', ['Начало', 'Початок'], { required: true }),
    f.date('endsAt', ['Приём работ до', 'Роботи приймаємо до'], { required: true }),
    f.date('votingStartsAt', ['Начало голосования', 'Початок голосування']),
    f.checkbox('hideVoteCounts', ['Скрывать голоса до итогов', 'Приховувати голоси до підсумків'], {
      defaultValue: true,
    }),
    f.textarea('artistComment', ['Слова артиста', 'Слова артиста'], { localized: true }),
    f.rel('winnerBadge', ['Значок победителя', 'Відзнака переможця'], 'badges'),
    f.date('votingEndsAt', ['Голосование до', 'Голосуємо до']),
    f.select('status', ['Состояние', 'Стан'], contestStatuses, {
      options: communityOptions(contestStatuses),
      required: true,
      defaultValue: 'draft',
    }),
    f.rel('winnerUpload', ['Работа победителя', 'Робота переможця'], 'fanUploads'),
  ],
});
