import { APIError, type GlobalConfig } from 'payload';

import { features } from '@/config/features';
import { f } from '@/modules/schema/fields';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { editSiteSettings } from '../modules/settings/access';
import { siteSettingsWriteSchema } from '../modules/settings/validation';

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  admin: { group: { ru: 'Настройки', uk: 'Налаштування' } },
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
            { value: 'realtime', label: { ru: 'Мгновенные обновления', uk: 'Миттєві оновлення' } },
            { value: 'demoTour', label: { ru: 'Демонстрационный тур', uk: 'Демонстраційний тур' } },
            { value: 'authVk', label: { ru: 'Вход через VK ID', uk: 'Вхід через VK ID' } },
          ],
        }),
        f.checkbox('enabled', ['Включён', 'Увімкнено']),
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
