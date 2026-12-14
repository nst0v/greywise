import { isDeepStrictEqual } from 'node:util';

import { richText } from './channel-posts';
import { day } from './writer';

import type { Locale } from '@/i18n/config';
import type { Poll, Post } from '@/payload-types';

// Frozen copies of the previous bilingual seed. Never match a row by its slug alone.
export const originalPoll = {
  ru: {
    title: 'Что показать в следующем влоге?',
    labels: ['Как проходит съёмочный день', 'Прогулку по любимым местам', 'Неудачные дубли'],
  },
  uk: {
    title: 'Про що зняти наступний влог?',
    labels: [
      'Один день на знімальному майданчику',
      'Прогулянка улюбленими місцями',
      'Кумедні дублі',
    ],
  },
};

export const originalNote = {
  series: 'together',
  format: 'projects',
  ru: [
    'Тему следующего влога выбираете вы',
    'Есть свободное воскресенье и камера. Пойдём гулять или останемся дома и разберём архив?',
    'В опросе можно поменять голос до самого конца. Если хочется предложить ещё одну тему, напишите под этой записью.',
  ],
  uk: [
    'Яким буде наступний влог?',
    'У неділю я вільна. Можна взяти камеру на прогулянку або влаштувати домашній перегляд архівних відео.',
    'Обирайте в опитуванні. А якщо маєте власну ідею, залиште її під цим дописом.',
  ],
} as const;

export const tripSlug = 'demo-blog-together';

function untouched(row: Poll | Post) {
  return (
    row.demo === true &&
    !row.deletedAt &&
    row._status === 'published' &&
    row.singleLanguage === false &&
    row.minLevel === 0 &&
    Boolean(row.publishedAt)
  );
}

export function originalSample(poll: Poll, post: Post, locale: Locale) {
  const { title, labels } = originalPoll[locale];
  const [headline, excerpt, body] = originalNote[locale];
  return (
    untouched(poll) &&
    untouched(post) &&
    !poll.resultPost &&
    poll.title === title &&
    Date.parse(poll.endsAt) - Date.parse(poll.publishedAt ?? '') === 7 * day &&
    poll.options?.length === labels.length &&
    poll.options.every((row, index) => row.id && row.label === labels[index]) &&
    post.slug === tripSlug &&
    post.series === originalNote.series &&
    post.format === originalNote.format &&
    post.title === headline &&
    post.excerpt === excerpt &&
    isDeepStrictEqual(post.body, richText(body)) &&
    !post.pinned &&
    !post.subtitle &&
    !post.cover &&
    !post.category &&
    !post.tags?.length &&
    !post.thread &&
    !post.legacyId &&
    !post.legacyUrl &&
    !post.migrationNotes &&
    !post.seo?.title &&
    !post.seo?.description &&
    !post.seo?.image
  );
}
