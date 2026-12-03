import { contentAccess } from '@/access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { eventStatuses } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const Events = defineCollection({
  slug: 'events',
  labels: { singular: { ru: 'Событие', uk: 'Подія' }, plural: { ru: 'Афиша', uk: 'Афіша' } },
  admin: { group: { ru: 'События', uk: 'Події' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.title(),
    f.slug(),
    f.rich('description', ['Описание', 'Опис'], { localized: true }),
    f.text('city', ['Город', 'Місто'], { localized: true, required: true }),
    f.text('venue', ['Площадка', 'Місце проведення'], { localized: true, required: true }),
    f.text('countryCode', ['Код страны', 'Код країни'], { minLength: 2, maxLength: 2 }),
    f.date('startsAt', ['Начало', 'Початок'], { required: true }),
    f.text('timezone', ['Часовой пояс', 'Часовий пояс'], {
      required: true,
      defaultValue: 'Europe/Kyiv',
    }),
    f.text('ticketUrl', ['Ссылка на билеты', 'Посилання на квитки']),
    f.select('status', ['Состояние', 'Стан'], eventStatuses, {
      required: true,
      defaultValue: 'scheduled',
      options: [
        { value: 'scheduled', label: { ru: 'Запланировано', uk: 'Заплановано' } },
        { value: 'postponed', label: { ru: 'Перенесено', uk: 'Перенесено' } },
        { value: 'canceled', label: { ru: 'Отменено', uk: 'Скасовано' } },
        { value: 'completed', label: { ru: 'Завершено', uk: 'Завершено' } },
      ],
    }),
    f.number('lat', ['Широта', 'Широта'], { min: -90, max: 90 }),
    f.number('lng', ['Долгота', 'Довгота'], { min: -180, max: 180 }),
    f.counter('goingCount', ['Собираются пойти', 'Планують піти']),
    f.rel('thread', ['Обсуждение', 'Обговорення'], 'threads'),
  ],
});
