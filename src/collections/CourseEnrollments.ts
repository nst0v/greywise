import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { enrollmentSources } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const CourseEnrollments = defineCollection({
  slug: 'courseEnrollments',
  labels: {
    singular: { ru: 'Доступ к курсу', uk: 'Доступ до курсу' },
    plural: { ru: 'Доступы к курсам', uk: 'Доступи до курсів' },
  },
  admin: { group: { ru: 'Курсы', uk: 'Курси' }, useAsTitle: 'id' },
  access: ownerAccess('user'),
  indexes: [{ fields: ['user', 'course'], unique: true }],
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.rel('course', ['Курс', 'Курс'], 'courses', { required: true }),
    f.select('source', ['Источник доступа', 'Джерело доступу'], enrollmentSources, {
      required: true,
      defaultValue: 'manual',
      options: [
        { value: 'external', label: { ru: 'Внешняя оплата', uk: 'Зовнішня оплата' } },
        { value: 'native', label: { ru: 'Оплата на портале', uk: 'Оплата на порталі' } },
        { value: 'manual', label: { ru: 'Выдан вручную', uk: 'Надано вручну' } },
      ],
    }),
    f.date('grantedAt', ['Начало доступа', 'Початок доступу'], { required: true }),
    f.date('expiresAt', ['Доступ до', 'Доступ до']),
  ],
});
