import { deny, editorsOnly } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const BackupReports = defineCollection({
  slug: 'backupReports',
  endpoints: [],
  labels: {
    singular: { ru: 'Отчёт о резервной копии', uk: 'Звіт про резервну копію' },
    plural: { ru: 'Резервные копии', uk: 'Резервні копії' },
  },
  admin: {
    group: { ru: 'Безопасность', uk: 'Безпека' },
    defaultColumns: ['completedAt', 'status', 'bytes', 'restoreTestedAt'],
  },
  access: { create: deny, read: editorsOnly, update: deny, delete: deny },
  fields: [
    f.select('status', ['Состояние', 'Стан'], ['completed', 'failed'], {
      required: true,
      options: [
        { value: 'completed', label: { ru: 'Копия сохранена', uk: 'Копію збережено' } },
        { value: 'failed', label: { ru: 'Ошибка', uk: 'Помилка' } },
      ],
    }),
    f.date('completedAt', ['Время завершения', 'Час завершення'], { required: true }),
    f.number('bytes', ['Размер, байт', 'Розмір, байт'], { min: 0 }),
    f.text('checksum', ['Контрольная сумма SHA-256', 'Контрольна сума SHA-256'], { maxLength: 64 }),
    f.date('restoreTestedAt', ['Проверка восстановления', 'Перевірка відновлення']),
  ],
});
