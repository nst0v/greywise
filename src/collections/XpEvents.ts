import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityTargets,
  xpEventTypes,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const XpEvents = defineCollection({
  slug: 'xpEvents',
  labels: {
    singular: { ru: 'Начисление опыта', uk: 'Нарахування досвіду' },
    plural: { ru: 'Начисления опыта', uk: 'Нарахування досвіду' },
  },
  admin: { group: { ru: 'Значки и опыт', uk: 'Відзнаки й досвід' } },
  access: { ...ownerAccess('user'), update: () => false, delete: () => false },
  fields: [
    f.text('eventKey', ['Ключ события', 'Ключ події'], { unique: true }),
    f.date('occurredAt', ['Время события', 'Час події']),
    f.date('revokedAt', ['Отозвано', 'Відкликано']),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.select('type', ['Причина', 'Причина'], xpEventTypes, {
      options: communityOptions(xpEventTypes),
      required: true,
    }),
    f.number('amount', ['Опыт', 'Досвід'], { required: true, min: 0 }),
    f.select('subjectCollection', ['Раздел источника', 'Розділ джерела'], communityTargets, {
      options: communityOptions(communityTargets),
    }),
    f.number('subjectId', ['Запись источника', 'Запис джерела'], { min: 1 }),
  ],
});
