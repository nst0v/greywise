import { contentAccess, isEditor } from '@/access';
import { currencies } from '@/i18n/config';
import { validateContentWrite } from '@/modules/content/model-validation';
import { readEpisodeBody } from '@/modules/courses/access';
import { portalBlocks } from '@/modules/schema/blocks';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import {
  annotationAnchors,
  courseStatuses,
  tariffStatuses,
  tariffStyles,
} from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const Courses = defineCollection({
  slug: 'courses',
  labels: { singular: { ru: 'Курс', uk: 'Курс' }, plural: { ru: 'Курсы', uk: 'Курси' } },
  admin: { group: { ru: 'Курсы', uk: 'Курси' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite, validateCommerceWrite] },
  fields: [
    f.title(),
    f.slug(),
    f.text('legacyUrl', ['Старый адрес', 'Стара адреса']),
    f.text('legacyId', ['Старый идентификатор', 'Старий ідентифікатор'], { unique: true }),
    f.json('migrationNotes', ['Отчёт переноса', 'Звіт перенесення'], {
      admin: { readOnly: true },
      access: { read: ({ req }) => isEditor(req.user) },
    }),
    f.text('promise', ['Главная мысль', 'Головна думка'], { localized: true }),
    f.rich('description', ['Описание', 'Опис'], { localized: true }),
    f.rel('cover', ['Обложка', 'Обкладинка'], 'media'),
    f.number('level', ['Уровень подготовки', 'Рівень підготовки'], { min: 0, defaultValue: 0 }),
    f.text('durationLabel', ['Продолжительность', 'Тривалість'], { localized: true }),
    f.select('status', ['Доступность', 'Доступність'], courseStatuses, {
      required: true,
      defaultValue: 'comingSoon',
      options: [
        { value: 'available', label: { ru: 'Можно присоединиться', uk: 'Можна долучитися' } },
        { value: 'soldOut', label: { ru: 'Мест нет', uk: 'Місць немає' } },
        { value: 'comingSoon', label: { ru: 'Скоро', uk: 'Незабаром' } },
      ],
    }),
    f.array(
      'episodes',
      ['Эпизоды', 'Епізоди'],
      [
        f.number('number', ['Номер', 'Номер'], { required: true, min: 1 }),
        f.text('title', ['Название', 'Назва'], { localized: true, required: true }),
        f.date('releaseDate', ['Дата выхода', 'Дата виходу']),
        f.rel('cover', ['Обложка', 'Обкладинка'], 'media'),
        f.textarea('summary', ['Коротко', 'Коротко'], { localized: true }),
        f.rich('body', ['Материал эпизода', 'Матеріал епізоду'], {
          localized: true,
          access: { read: readEpisodeBody },
        }),
        f.checkbox('isFreePreview', ['Открытый эпизод', 'Відкритий епізод'], {
          defaultValue: false,
        }),
        f.array(
          'lessons',
          ['Уроки', 'Уроки'],
          [
            f.text('title', ['Название', 'Назва'], { localized: true, required: true }),
            f.number('duration', ['Длительность, секунды', 'Тривалість, секунди'], { min: 0 }),
          ],
        ),
      ],
    ),
    f.array(
      'stats',
      ['Курс в числах', 'Курс у числах'],
      [
        f.text('value', ['Значение', 'Значення'], { required: true }),
        f.text('label', ['Подпись', 'Підпис'], { localized: true, required: true }),
      ],
    ),
    f.array(
      'audienceChecklist',
      ['Кому близко', 'Кому відгукнеться'],
      [f.text('text', ['Текст', 'Текст'], { localized: true, required: true })],
    ),
    f.array(
      'outcomes',
      ['Что останется с вами', 'Що залишиться з вами'],
      [f.text('text', ['Текст', 'Текст'], { localized: true, required: true })],
    ),
    f.group(
      'instructor',
      ['Кто ведёт курс', 'Хто веде курс'],
      [
        f.rel('user', ['Профиль', 'Профіль'], 'users'),
        f.text('name', ['Имя', 'Ім’я'], { localized: true }),
        f.textarea('bio', ['О преподавателе', 'Про викладача'], { localized: true }),
      ],
    ),
    f.array(
      'testimonials',
      ['Отзывы', 'Відгуки'],
      [
        f.text('name', ['Имя', 'Ім’я'], { localized: true, required: true }),
        f.textarea('text', ['Отзыв', 'Відгук'], { localized: true, required: true }),
        f.rel('photo', ['Фотография', 'Світлина'], 'media'),
      ],
    ),
    f.rel('faqItems', ['Вопросы и ответы', 'Запитання та відповіді'], 'faqs', { hasMany: true }),
    f.array(
      'tariffs',
      ['Тарифы', 'Тарифи'],
      [
        f.text('name', ['Название', 'Назва'], { localized: true, required: true }),
        f.rel('photo', ['Фотография', 'Світлина'], 'media'),
        f.select('style', ['Оформление', 'Оформлення'], tariffStyles, {
          required: true,
          defaultValue: 'paper',
          options: [
            { value: 'paper', label: { ru: 'Бумага', uk: 'Папір' } },
            { value: 'peach', label: { ru: 'Персик', uk: 'Персик' } },
            { value: 'olive', label: { ru: 'Олива', uk: 'Олива' } },
          ],
        }),
        f.array(
          'features',
          ['Что входит', 'Що входить'],
          [
            f.text('text', ['Текст', 'Текст'], { localized: true, required: true }),
            f.text('tooltip', ['Подсказка', 'Підказка'], { localized: true }),
            f.checkbox('included', ['Включено', 'Включено'], { defaultValue: true }),
          ],
        ),
        f.array(
          'prices',
          ['Цены', 'Ціни'],
          [
            f.select('currency', ['Валюта', 'Валюта'], currencies, { required: true }),
            f.number('amount', ['Цена в минимальных единицах', 'Ціна в найменших одиницях'], {
              required: true,
              min: 0,
            }),
            f.number('vipAmount', ['Цена для VIP', 'Ціна для VIP'], { min: 0 }),
          ],
        ),
        f.group(
          'installment',
          ['Рассрочка', 'Розстрочка'],
          [
            f.number('months', ['Месяцев', 'Місяців'], { min: 1 }),
            f.array(
              'prices',
              ['Платёж за месяц', 'Платіж за місяць'],
              [
                f.select('currency', ['Валюта', 'Валюта'], currencies, { required: true }),
                f.number('amount', ['Сумма', 'Сума'], { required: true, min: 0 }),
              ],
            ),
          ],
        ),
        f.number('seatsTotal', ['Всего мест', 'Усього місць'], { min: 0 }),
        f.number('seatsLeft', ['Свободных мест', 'Вільних місць'], { min: 0 }),
        f.select('status', ['Доступность', 'Доступність'], tariffStatuses, {
          required: true,
          defaultValue: 'available',
          options: [
            { value: 'available', label: { ru: 'Есть места', uk: 'Є місця' } },
            { value: 'soldOut', label: { ru: 'Мест нет', uk: 'Місць немає' } },
          ],
        }),
        f.number(
          'accessAfterSeasonMonths',
          ['Месяцев доступа после потока', 'Місяців доступу після потоку'],
          { min: 0 },
        ),
      ],
    ),
    f.group(
      'schedule',
      ['Расписание', 'Розклад'],
      [
        f.date('startDate', ['Начало', 'Початок']),
        f.date('endDate', ['Завершение', 'Завершення']),
        f.text('label', ['Подпись', 'Підпис'], { localized: true }),
      ],
    ),
    f.rel('reels', ['Видео для обложки', 'Відео для обкладинки'], 'reels', { hasMany: true }),
    f.array(
      'annotations',
      ['Рукописные заметки', 'Рукописні нотатки'],
      [
        f.text('text', ['Текст', 'Текст'], { localized: true, required: true }),
        f.number('x', ['По горизонтали, %', 'По горизонталі, %'], { min: 0, max: 100 }),
        f.number('y', ['По вертикали, %', 'По вертикалі, %'], { min: 0, max: 100 }),
        f.select('anchor', ['Точка привязки', 'Точка прив’язки'], annotationAnchors, {
          defaultValue: 'center',
          options: [
            { value: 'topLeft', label: { ru: 'Сверху слева', uk: 'Угорі ліворуч' } },
            { value: 'topRight', label: { ru: 'Сверху справа', uk: 'Угорі праворуч' } },
            { value: 'bottomLeft', label: { ru: 'Снизу слева', uk: 'Унизу ліворуч' } },
            { value: 'bottomRight', label: { ru: 'Снизу справа', uk: 'Унизу праворуч' } },
            { value: 'center', label: { ru: 'В центре', uk: 'У центрі' } },
          ],
        }),
      ],
    ),
    f.text('externalCheckoutUrl', ['Внешняя оплата', 'Зовнішня оплата']),
    f.checkbox('nativeCheckoutEnabled', ['Оплата на портале', 'Оплата на порталі'], {
      defaultValue: false,
    }),
    f.number('minLevelDiscount', ['Уровень для скидки', 'Рівень для знижки'], {
      min: 0,
      defaultValue: 0,
    }),
    f.number('order', ['Порядок', 'Порядок'], { defaultValue: 0 }),
    {
      name: 'layout',
      type: 'blocks',
      label: { ru: 'Своя последовательность блоков', uk: 'Власна послідовність блоків' },
      localized: true,
      blocks: portalBlocks,
    },
  ],
});
