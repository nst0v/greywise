import { z } from 'zod';

export const series = {
  stories: { ru: 'Не вошло в сторис', uk: 'Поза сториз' },
  answers: { ru: 'Вы спрашивали', uk: 'Ви запитували' },
  archive: { ru: 'Из архива', uk: 'З архіву' },
  backstage: { ru: 'За кадром', uk: 'За лаштунками' },
  fans: { ru: 'Ваши работы', uk: 'Ваші роботи' },
  together: { ru: 'Выбираем вместе', uk: 'Обираємо разом' },
  week: { ru: 'Неделя в фотографиях', uk: 'Тиждень у світлинах' },
} as const;

export const formats = {
  personal: { ru: 'Личное', uk: 'Особисте' },
  backstage: { ru: 'За кадром', uk: 'За лаштунками' },
  photo: { ru: 'Фото', uk: 'Фото' },
  video: { ru: 'Видео', uk: 'Відео' },
  answers: { ru: 'Ответы', uk: 'Відповіді' },
  projects: { ru: 'Проекты', uk: 'Проєкти' },
} as const;

export const seriesSchema = z.enum(Object.keys(series) as (keyof typeof series)[]);
export const formatSchema = z.enum(Object.keys(formats) as (keyof typeof formats)[]);
export type PostSeries = keyof typeof series;
export type PostFormat = keyof typeof formats;
