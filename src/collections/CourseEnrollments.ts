import { editorsOnly, isEditor, isOwner, ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { enrollmentSources } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const CourseEnrollments = defineCollection({
  slug: 'courseEnrollments',
  endpoints: [],
  labels: {
    singular: { ru: 'Доступ к курсу', uk: 'Доступ до курсу' },
    plural: { ru: 'Доступы к курсам', uk: 'Доступи до курсів' },
  },
  admin: { group: { ru: 'Курсы', uk: 'Курси' }, useAsTitle: 'id' },
  access: {
    ...ownerAccess('user'),
    read: ({ req }) =>
      isEditor(req.user) ||
      (isOwner(req.user, req.user?.id) && req.user ? { user: { equals: req.user.id } } : false),
    create: editorsOnly,
    update: editorsOnly,
    delete: editorsOnly,
  },
  indexes: [{ fields: ['user', 'course'], unique: true }],
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.rel('payment', ['Оплата', 'Оплата'], 'payments'),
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
    f.date('completedAt', ['Курс завершён', 'Курс завершено']),
  ],
});
