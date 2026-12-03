import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { attendanceTypes } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const EventAttendance = defineCollection({
  slug: 'eventAttendance',
  labels: {
    singular: { ru: 'Посещение', uk: 'Відвідування' },
    plural: { ru: 'Посещения событий', uk: 'Відвідування подій' },
  },
  admin: { group: { ru: 'События', uk: 'Події' }, useAsTitle: 'id' },
  access: ownerAccess('user'),
  indexes: [{ fields: ['event', 'user', 'type'], unique: true }],
  fields: [
    f.rel('event', ['Событие', 'Подія'], 'events', { required: true }),
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.select('type', ['Тип посещения', 'Тип відвідування'], attendanceTypes, {
      required: true,
      defaultValue: 'going',
      options: [
        { value: 'going', label: { ru: 'Планирует пойти', uk: 'Планує піти' } },
        { value: 'attended', label: { ru: 'Был на событии', uk: 'Відвідав подію' } },
      ],
    }),
    f.date('verifiedAt', ['Подтверждено', 'Підтверджено']),
  ],
});
