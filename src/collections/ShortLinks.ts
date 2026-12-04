import { APIError } from 'payload';

import { editorAccess } from '@/access';
import { getAdminMessages } from '@/i18n/admin';
import { publicPathSchema, shortLinkSlugSchema } from '@/modules/analytics/schema';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const ShortLinks = defineCollection({
  slug: 'shortLinks',
  endpoints: [],
  labels: {
    singular: { ru: 'Короткая ссылка', uk: 'Коротке посилання' },
    plural: { ru: 'Короткие ссылки', uk: 'Короткі посилання' },
  },
  admin: { useAsTitle: 'slug', group: { ru: 'Статистика', uk: 'Статистика' } },
  access: editorAccess,
  hooks: {
    beforeValidate: [
      validateCommerceWrite,
      ({ data, req }) => {
        if (data?.slug !== undefined && !shortLinkSlugSchema.safeParse(data.slug).success)
          throw new APIError(getAdminMessages(req.i18n.language).schema.invalidCommerce, 400);
        for (const field of ['targetPath', 'localizedTarget']) {
          const value: unknown = data?.[field];
          const values = value && typeof value === 'object' ? Object.values(value) : [value];
          if (
            values.some(
              (entry) =>
                entry != null && entry !== '' && !publicPathSchema.safeParse(entry).success,
            )
          )
            throw new APIError(getAdminMessages(req.i18n.language).schema.invalidCommerce, 400);
        }
        return data;
      },
    ],
  },
  fields: [
    f.text('slug', ['Ключ ссылки', 'Ключ посилання'], {
      required: true,
      unique: true,
      maxLength: 80,
    }),
    f.text('targetPath', ['Путь назначения', 'Шлях призначення'], { required: true }),
    f.text('localizedTarget', ['Адрес на выбранном языке', 'Адреса вибраною мовою'], {
      localized: true,
    }),
    f.counter('clicks', ['Переходов', 'Переходів']),
  ],
});
