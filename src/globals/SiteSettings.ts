import { APIError, type GlobalConfig } from 'payload';

import { features } from '@/config/features';
import { f } from '@/modules/schema/fields';
import { withTextChecks } from '@/modules/text-audit/admin-fields';
import { enforceGlobalTextPublication } from '@/modules/text-audit/admin-policy';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { canEditSiteSettings, editSiteSettings } from '../modules/settings/access';
import { siteSettingsWriteSchema } from '../modules/settings/validation';

const siteSettings: GlobalConfig = {
  slug: 'site-settings',
  admin: {
    hidden: ({ user }) => !canEditSiteSettings(user),
    group: { ru: 'Настройки', uk: 'Налаштування' },
  },
  label: adminLabels((messages) => messages.settings.title),
  access: { read: () => true, update: editSiteSettings },
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const parsed = siteSettingsWriteSchema.safeParse(data ?? {});
        if (!parsed.success) {
          const messages = getAdminMessages(req.i18n.language);
          throw new APIError(messages.settings.invalid, 400);
        }
        return parsed.data;
      },
    ],
  },
  fields: [
    f.checkbox('maintenanceMode', ['Техническая пауза', 'Технічна перерва'], {
      defaultValue: false,
      admin: {
        description: {
          ru: 'Сайт покажет страницу паузы. Админка и вход останутся доступны.',
          uk: 'Відвідувачі побачать сторінку перерви. Адмінка та вхід залишаться доступними.',
        },
      },
    }),
    f.textarea('maintenanceMessage', ['Сообщение на время паузы', 'Повідомлення на час перерви'], {
      localized: true,
      maxLength: 600,
    }),
    f.textarea('audienceDescription', ['Аудитория и демография', 'Аудиторія та демографія'], {
      localized: true,
      maxLength: 2000,
    }),
    f.array(
      'adFormats',
      ['Рекламные форматы', 'Рекламні формати'],
      [
        f.text('title', ['Формат', 'Формат'], { required: true, localized: true }),
        f.textarea('description', ['Описание', 'Опис'], { localized: true }),
        f.number('amount', ['Цена от, в копейках или центах', 'Ціна від, у копійках або центах'], {
          required: true,
          min: 0,
        }),
        f.select('currency', ['Валюта', 'Валюта'], ['EUR', 'RUB', 'UAH'], { required: true }),
      ],
    ),
    f.array(
      'adCases',
      ['Примеры сотрудничества', 'Приклади співпраці'],
      [
        f.text('title', ['Заголовок', 'Заголовок'], { required: true, localized: true }),
        f.textarea('body', ['История и результаты', 'Історія та результати'], {
          required: true,
          localized: true,
        }),
        f.checkbox(
          'placeholder',
          ['Это пример, а не проведённая кампания', 'Це зразок, а не проведена кампанія'],
          { defaultValue: true },
        ),
      ],
    ),
    f.text('siteTitle', ['Название сайта', 'Назва сайту'], { localized: true }),
    f.textarea('siteDescription', ['Описание сайта', 'Опис сайту'], { localized: true }),
    f.array(
      'socialLinks',
      ['Социальные сети', 'Соціальні мережі'],
      [
        f.text('label', ['Название', 'Назва'], { localized: true, required: true }),
        f.text('url', ['Ссылка', 'Посилання'], { required: true }),
      ],
    ),
    f.array(
      'contactEmails',
      ['Контактная почта', 'Контактна пошта'],
      [
        f.text('label', ['Для чего писать', 'З якого приводу писати'], { localized: true }),
        {
          name: 'email',
          type: 'email',
          label: { ru: 'Адрес', uk: 'Адреса' },
          required: true,
          index: true,
        },
      ],
    ),
    f.array(
      'mediaKitNumbers',
      ['Медиакит в числах', 'Медіакіт у числах'],
      [
        f.number('value', ['Значение', 'Значення'], { required: true, min: 0 }),
        f.text('label', ['Подпись', 'Підпис'], { localized: true, required: true }),
        f.date('measuredAt', ['Дата замера', 'Дата вимірювання']),
      ],
    ),
    f.array(
      'featureOverrides',
      ['Разделы портала', 'Розділи порталу'],
      [
        f.select('feature', ['Раздел', 'Розділ'], Object.keys(features), {
          required: true,
          options: [
            { value: 'music', label: { ru: 'Музыка', uk: 'Музика' } },
            { value: 'watch', label: { ru: 'Видео', uk: 'Відео' } },
            { value: 'fans', label: { ru: 'Фан-клуб', uk: 'Фан-клуб' } },
            { value: 'events', label: { ru: 'Афиша', uk: 'Афіша' } },
            { value: 'account', label: { ru: 'Личный кабинет', uk: 'Особистий кабінет' } },
            { value: 'shop', label: { ru: 'Магазин', uk: 'Крамниця' } },
            { value: 'forum', label: { ru: 'Сообщество', uk: 'Спільнота' } },
            { value: 'fanUploads', label: { ru: 'Работы участников', uk: 'Роботи учасників' } },
            { value: 'vip', label: { ru: 'VIP', uk: 'VIP' } },
            { value: 'adsPage', label: { ru: 'Сотрудничество', uk: 'Співпраця' } },
            { value: 'contests', label: { ru: 'Конкурсы', uk: 'Конкурси' } },
            { value: 'courses', label: { ru: 'Курсы', uk: 'Курси' } },
            { value: 'blog', label: { ru: 'Журнал', uk: 'Журнал' } },
            {
              value: 'giftSubscriptions',
              label: { ru: 'Подарочные подписки', uk: 'Подарункові підписки' },
            },
            { value: 'chat', label: { ru: 'Общий чат', uk: 'Спільний чат' } },
            { value: 'questions', label: { ru: 'Вопросы блогеру', uk: 'Запитання до блогера' } },
            { value: 'polls', label: { ru: 'Опросы', uk: 'Опитування' } },
            { value: 'realtime', label: { ru: 'Мгновенные обновления', uk: 'Миттєві оновлення' } },
            { value: 'demoTour', label: { ru: 'Демонстрационный тур', uk: 'Демонстраційний тур' } },
            { value: 'authVk', label: { ru: 'Вход через VK ID', uk: 'Вхід через VK ID' } },
          ],
        }),
        f.checkbox('enabled', ['Включён', 'Увімкнено'], {
          admin: {
            description: {
              ru: 'Отключение скроет раздел и закроет его адреса. Данные и купленный доступ сохраняются. Недоступные в сборке функции включаются при развёртывании.',
              uk: 'Вимкнення сховає розділ і закриє його адреси. Дані та придбаний доступ збережуться. Недоступні у збірці функції вмикаються під час розгортання.',
            },
          },
        }),
      ],
    ),
    {
      name: 'announcement',
      type: 'text',
      localized: true,
      maxLength: 160,
      label: adminLabels((messages) => messages.settings.announcement),
    },
    {
      name: 'footerCredit',
      type: 'text',
      localized: true,
      maxLength: 160,
      label: adminLabels((messages) => messages.settings.footerCredit),
    },
    {
      name: 'telegramUrl',
      type: 'text',
      localized: true,
      label: adminLabels((messages) => messages.settings.telegramUrl),
    },
  ],
};

export const SiteSettings: GlobalConfig = {
  ...siteSettings,
  fields: withTextChecks(siteSettings.fields),
  hooks: {
    ...siteSettings.hooks,
    beforeChange: [
      ...(siteSettings.hooks?.beforeChange ?? []),
      enforceGlobalTextPublication(siteSettings.fields),
    ],
  },
};
