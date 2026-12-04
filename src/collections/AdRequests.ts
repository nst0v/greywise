import { editorAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { adRequestStatuses, commerceOptions } from '@/modules/schema/commerce-constants';
import { f } from '@/modules/schema/fields';

export const AdRequests = defineCollection({
  slug: 'adRequests',
  labels: {
    singular: { ru: 'Заявка на сотрудничество', uk: 'Запит на співпрацю' },
    plural: { ru: 'Заявки на сотрудничество', uk: 'Запити на співпрацю' },
  },
  endpoints: [],
  admin: {
    useAsTitle: 'company',
    defaultColumns: ['company', 'status', 'email', 'createdAt'],
    listSearchableFields: ['company', 'contactName', 'email'],
    group: { ru: 'Деловые обращения', uk: 'Ділові звернення' },
  },
  access: editorAccess,
  fields: [
    f.select('locale', ['Язык ответа', 'Мова відповіді'], ['ru', 'uk'], {
      defaultValue: 'ru',
      required: true,
    }),
    f.json('deliveryReceipts', ['Доставка команде', 'Доставка команді'], {
      access: { create: () => false, update: () => false },
      admin: { readOnly: true },
    }),
    f.text('company', ['Компания', 'Компанія'], { required: true, maxLength: 200 }),
    f.text('contactName', ['Контактное лицо', 'Контактна особа'], {
      required: true,
      maxLength: 200,
    }),
    {
      name: 'email',
      type: 'email',
      label: { ru: 'Почта', uk: 'Пошта' },
      required: true,
      index: true,
    },
    f.textarea('message', ['Сообщение', 'Повідомлення'], { required: true, maxLength: 5000 }),
    f.select('status', ['Статус', 'Статус'], adRequestStatuses, {
      required: true,
      defaultValue: 'new',
      options: commerceOptions(adRequestStatuses),
    }),
  ],
});
