import { APIError } from 'payload';
import { z } from 'zod';

import { editorsOnly } from '@/access';
import { getAdminMessages } from '@/i18n/admin';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

const statusOptions = [
  ['pending', 'Новое обращение', 'Нове звернення'],
  ['reviewing', 'На рассмотрении', 'На розгляді'],
  ['removed', 'Материал скрыт', 'Матеріал приховано'],
  ['dismissed', 'Без мер', 'Без заходів'],
  ['counterPending', 'Встречное уведомление', 'Зустрічне повідомлення'],
  ['restored', 'Восстановлено', 'Відновлено'],
  ['upheld', 'Ограничение сохранено', 'Обмеження збережено'],
] as const;
export const CopyrightNotices = defineCollection({
  slug: 'copyrightNotices',
  endpoints: [],
  labels: {
    singular: { ru: 'Обращение о правах', uk: 'Звернення щодо прав' },
    plural: { ru: 'Авторские права', uk: 'Авторські права' },
  },
  admin: {
    group: { ru: 'Безопасность', uk: 'Безпека' },
    useAsTitle: 'reference',
    defaultColumns: ['reference', 'kind', 'status', 'createdAt'],
  },
  access: {
    create: ({ req }) => req.context.copyrightSubmission === true,
    read: editorsOnly,
    update: editorsOnly,
    delete: () => false,
  },
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        if (!data) return data;
        if (data.email && !z.email().safeParse(data.email).success)
          throw new APIError(getAdminMessages(req.i18n.language).pages.invalid, 400);
        if (data.kind === 'counter' && !data.originalNotice)
          throw new APIError(getAdminMessages(req.i18n.language).pages.invalid, 400);
        return data;
      },
    ],
  },
  fields: [
    f.text('reference', ['Номер обращения', 'Номер звернення'], {
      required: true,
      unique: true,
      admin: { readOnly: true },
      access: { update: () => false },
    }),
    f.select('kind', ['Тип', 'Тип'], ['notice', 'counter'], {
      required: true,
      options: [
        { value: 'notice', label: { ru: 'Уведомление', uk: 'Повідомлення' } },
        { value: 'counter', label: { ru: 'Оспаривание', uk: 'Оскарження' } },
      ],
      access: { update: () => false },
    }),
    f.rel('originalNotice', ['Исходное обращение', 'Початкове звернення'], 'copyrightNotices', {
      access: { update: () => false },
    }),
    f.text('claimant', ['Заявитель', 'Заявник'], {
      required: true,
      maxLength: 160,
      access: { update: () => false },
    }),
    f.text('email', ['Почта для ответа', 'Пошта для відповіді'], {
      required: true,
      maxLength: 254,
      access: { update: () => false },
    }),
    f.text('contentUrl', ['Ссылка на материал', 'Посилання на матеріал'], {
      required: true,
      maxLength: 2000,
      access: { update: () => false },
    }),
    f.textarea('work', ['Работа и основание прав', 'Робота та підстава прав'], {
      required: true,
      maxLength: 4000,
      access: { update: () => false },
    }),
    f.textarea('explanation', ['Обстоятельства', 'Обставини'], {
      required: true,
      maxLength: 4000,
      access: { update: () => false },
    }),
    f.text('signature', ['Подпись', 'Підпис'], {
      required: true,
      maxLength: 160,
      access: { update: () => false },
    }),
    f.select('locale', ['Язык ответа', 'Мова відповіді'], ['ru', 'uk'], {
      required: true,
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
      access: { update: () => false },
    }),
    f.select(
      'status',
      ['Состояние', 'Стан'],
      statusOptions.map(([value]) => value),
      {
        required: true,
        defaultValue: 'pending',
        options: statusOptions.map(([value, ru, uk]) => ({ value, label: { ru, uk } })),
      },
    ),
    f.textarea('decision', ['Решение и ответ заявителю', 'Рішення та відповідь заявнику'], {
      maxLength: 4000,
    }),
    f.date('authorNotifiedAt', ['Автор уведомлён', 'Автора повідомлено']),
    f.date('claimantNotifiedAt', ['Заявитель уведомлён', 'Заявника повідомлено']),
    f.date('reviewDeadline', ['Срок юридического рассмотрения', 'Строк юридичного розгляду']),
  ],
});
