import { editorAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const TicketCodes = defineCollection({
  slug: 'ticketCodes',
  labels: {
    singular: { ru: 'Билетный код', uk: 'Квитковий код' },
    plural: { ru: 'Билетные коды', uk: 'Квиткові коди' },
  },
  admin: {
    group: { ru: 'События', uk: 'Події' },
    useAsTitle: 'id',
    components: { beforeList: ['/components/admin/BadgeAdmin#TicketCodeImport'] },
  },
  endpoints: [],
  access: { ...editorAccess, create: () => false, update: () => false, delete: () => false },
  fields: [
    f.rel('event', ['Событие', 'Подія'], 'events', { required: true }),
    f.text('codeHash', ['Хеш кода', 'Хеш коду'], { required: true, unique: true }),
    f.rel('claimedBy', ['Использовал', 'Використав'], 'users'),
    f.date('claimedAt', ['Дата использования', 'Дата використання']),
  ],
});
