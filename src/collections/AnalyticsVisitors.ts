import { deny, editorsOnly } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const AnalyticsVisitors = defineCollection({
  slug: 'analyticsVisitors',
  labels: {
    singular: { ru: 'Участник статистики', uk: 'Учасник статистики' },
    plural: { ru: 'Участники статистики', uk: 'Учасники статистики' },
  },
  admin: { hidden: true, group: { ru: 'Статистика', uk: 'Статистика' } },
  access: { create: deny, read: editorsOnly, update: deny, delete: deny },
  fields: [
    f.text('visitorHash', ['Анонимный ключ', 'Анонімний ключ'], { required: true, unique: true }),
    f.text('accountHash', ['Ключ регистрации', 'Ключ реєстрації'], { unique: true }),
    f.date('firstSeen', ['Первое посещение', 'Перше відвідування'], { required: true }),
    f.date('lastSeen', ['Последнее посещение', 'Останнє відвідування'], { required: true }),
    f.date('registeredAt', ['Регистрация', 'Реєстрація']),
    f.date('vipAt', ['Первая VIP-покупка', 'Перша VIP-купівля']),
    f.date('courseAt', ['Первая покупка курса', 'Перша купівля курсу']),
  ],
});
