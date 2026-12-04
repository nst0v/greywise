import { isEditor } from '@/access';

import type { CollectionConfig, Field } from 'payload';

const labels: Record<string, { ru: string; uk: string }> = {
  input: { ru: 'Входные данные', uk: 'Вхідні дані' },
  output: { ru: 'Результат', uk: 'Результат' },
  taskStatus: { ru: 'Состояние шагов', uk: 'Стан кроків' },
  completedAt: { ru: 'Завершено', uk: 'Завершено' },
  totalTried: { ru: 'Число попыток', uk: 'Кількість спроб' },
  hasError: { ru: 'Остановлено с ошибкой', uk: 'Зупинено через помилку' },
  error: { ru: 'Ошибка', uk: 'Помилка' },
  log: { ru: 'История попыток', uk: 'Історія спроб' },
  executedAt: { ru: 'Начало попытки', uk: 'Початок спроби' },
  taskSlug: { ru: 'Задание', uk: 'Завдання' },
  taskID: { ru: 'Номер шага', uk: 'Номер кроку' },
  workflowSlug: { ru: 'Сценарий', uk: 'Сценарій' },
  state: { ru: 'Состояние', uk: 'Стан' },
  queue: { ru: 'Очередь', uk: 'Черга' },
  waitUntil: { ru: 'Следующая попытка', uk: 'Наступна спроба' },
  processing: { ru: 'Выполняется', uk: 'Виконується' },
};

function reviewFields(fields: Field[]): Field[] {
  return fields.map((field): Field => {
    if (field.type === 'tabs')
      return {
        ...field,
        tabs: field.tabs.map((tab) => ({
          ...tab,
          label: { ru: 'Состояние', uk: 'Стан' },
          fields: reviewFields(tab.fields),
        })),
      };
    return {
      ...field,
      ...('name' in field && labels[field.name] ? { label: labels[field.name] } : {}),
      ...('fields' in field ? { fields: reviewFields(field.fields) } : {}),
      admin: {
        ...field.admin,
        description: undefined,
        readOnly: true,
        ...(field.type === 'json'
          ? {
              components: {
                ...field.admin?.components,
                Field: '/components/admin/JobJsonField#JobJsonField',
              },
            }
          : {}),
      },
    } as Field;
  });
}

export function configureJobReview({
  defaultJobsCollection,
}: {
  defaultJobsCollection: CollectionConfig;
}): CollectionConfig {
  return {
    ...defaultJobsCollection,
    labels: {
      singular: { ru: 'Фоновое задание', uk: 'Фонове завдання' },
      plural: { ru: 'Фоновые задания', uk: 'Фонові завдання' },
    },
    access: {
      admin: ({ req }) => isEditor(req.user),
      read: ({ req }) => isEditor(req.user),
      create: () => false,
      update: () => false,
      delete: () => false,
    },
    admin: {
      ...defaultJobsCollection.admin,
      group: { ru: 'Система', uk: 'Система' },
      hidden: ({ user }) => !isEditor(user),
      defaultColumns: ['taskSlug', 'hasError', 'totalTried', 'waitUntil', 'completedAt'],
      listSearchableFields: ['queue'],
    },
    fields: reviewFields(defaultJobsCollection.fields),
  };
}
