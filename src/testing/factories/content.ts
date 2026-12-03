import { createHash } from 'node:crypto';

import type { Locale } from '@/i18n/config';
import type { Post } from '@/payload-types';

export function lexicalText(text: string): Post['body'] {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: [
            { type: 'text', version: 1, text, detail: 0, format: 0, mode: 'normal', style: '' },
          ],
        },
      ],
    },
  };
}

type Factory = (
  locale: Locale,
  index: number,
  refs: Record<string, number>,
) => Record<string, unknown>;
const pick = (locale: Locale, ru: string, uk: string) => (locale === 'ru' ? ru : uk);
const published = { _status: 'published', publishedAt: '2026-01-01T10:00:00.000Z' };
const named = (locale: Locale, index: number, name: string, ru: string, uk: string) => ({
  ...published,
  title: `${pick(locale, ru, uk)} ${index}`,
  slug: `${name}-${locale}-${index}`,
});

export const contentFactories: Record<string, Factory> = {
  albums: (locale, index) => ({
    ...named(locale, index, 'album', 'Тихий вечер', 'Тихий вечір'),
    type: 'ep',
    releaseDate: '2026-11-01T10:00:00.000Z',
    description: pick(locale, 'Песни, которые мы записали дома.', 'Пісні, що народилися вдома.'),
    isPublished: true,
  }),
  tracks: (locale, index, refs) => ({
    ...named(locale, index, 'track', 'В открытом окне', 'Біля відчиненого вікна'),
    album: refs.albums,
    duration: 218,
    minLevel: 0,
    position: index,
    lyrics: lexicalText(
      pick(
        locale,
        'Оставь окно открытым, я услышу твой голос.',
        'Залиш вікно відчиненим — я впізнаю твій голос.',
      ),
    ),
  }),
  videos: (locale, index) => ({
    ...named(locale, index, 'video', 'Песня на кухне', 'Пісня на кухні'),
    provider: 'youtube',
    externalId: `demo-video-${index}`,
    description: pick(locale, 'Один дубль и чашка остывшего чая.', 'Один дубль, а чай уже вистиг.'),
    minLevel: 0,
  }),
  galleryAlbums: (locale, index) =>
    named(locale, index, 'gallery', 'Между песнями', 'Поміж піснями'),
  galleryItems: (locale, index, refs) => ({
    ...published,
    album: refs.galleryAlbums,
    photo: { relationTo: 'media', value: refs.media },
    caption: `${pick(locale, 'Свет перед репетицией', 'Світло перед репетицією')} ${index}`,
    minLevel: 0,
    takenAt: '2026-11-01T14:30:00.000Z',
  }),
  events: (locale, index) => ({
    ...named(locale, index, 'event', 'Вечер рядом', 'Вечір поруч'),
    city: pick(locale, 'Город из примера', 'Місто з прикладу'),
    venue: pick(locale, 'Учебная сцена', 'Навчальна сцена'),
    countryCode: 'UA',
    startsAt: '2027-03-20T17:00:00.000Z',
    timezone: 'Europe/Kyiv',
    status: 'scheduled',
  }),
  eventAttendance: (_locale, _index, refs) => ({
    event: refs.events,
    user: refs.users,
    type: 'going',
  }),
  ticketCodes: (locale, index, refs) => ({
    event: refs.events,
    codeHash: createHash('sha256').update(`demo-ticket-${locale}-${index}`).digest('hex'),
  }),
  postCategories: (locale, index) =>
    named(locale, index, 'category', 'Из записной книжки', 'Із записника'),
  posts: (locale, index, refs) => ({
    ...named(locale, index, 'post', 'Когда песня ещё шёпот', 'Поки пісня ще шепоче'),
    excerpt: pick(
      locale,
      'Записала несколько строк после репетиции.',
      'Після репетиції лишилося кілька рядків.',
    ),
    body: lexicalText(
      pick(
        locale,
        'Сегодня на репетиции мы оставили паузу в самом конце. Кажется, она сказала больше, чем слова.',
        'Сьогодні на репетиції наприкінці залишили тишу. Здається, вона промовила більше за слова.',
      ),
    ),
    category: refs.postCategories,
    author: refs.users,
    minLevel: 0,
  }),
  news: (locale, index) => ({
    ...named(locale, index, 'news', 'Запись уже готова', 'Запис уже готовий'),
    body: lexicalText(
      pick(
        locale,
        'Сохранили живой звук репетиции. Скоро поделимся.',
        'Зберегли живий звук із репетиції. Невдовзі поділимося.',
      ),
    ),
  }),
  pages: (locale, index) => ({
    ...named(locale, index, 'page', 'Оставайся рядом', 'Залишайся поруч'),
    key: `demo-page-${locale}-${index}`,
    status: 'published',
    body: lexicalText(
      pick(
        locale,
        'Здесь можно слушать, читать и находить своих.',
        'Тут можна слухати, читати й зустрічати своїх.',
      ),
    ),
    layout: [
      {
        blockType: 'manifesto',
        title: pick(locale, 'Наше место', 'Наш простір'),
        text: pick(
          locale,
          'Пусть здесь будет слышен каждый голос.',
          'Нехай тут почують кожен голос.',
        ),
      },
    ],
  }),
  faqs: (locale, index) => ({
    ...published,
    question: `${pick(locale, 'Где послушать песни?', 'Де послухати пісні?')} ${index}`,
    answer: lexicalText(
      pick(
        locale,
        'Открой раздел «Музыка». Там собраны релизы и ссылки на площадки.',
        'Зазирни в розділ «Музика»: там є релізи й посилання на платформи.',
      ),
    ),
    group: 'music',
    sort: index,
  }),
  redirects: (locale, index) => ({
    fromPath: `/old-example-${locale}-${index}`,
    toPath: `/${locale}/music`,
    locale,
    status: 301,
  }),
  reels: (locale, index) => ({
    ...named(locale, index, 'reel', 'Несколько секунд с репетиции', 'Кілька секунд із репетиції'),
    platform: 'instagram',
    kind: 'reel',
    url: `https://example.invalid/reel/${locale}/${index}`,
    sort: index,
    isFeatured: true,
  }),
  courses: (locale, index, refs) => ({
    ...named(locale, index, 'course', 'Голос без спешки', 'Голос без поспіху'),
    promise: pick(
      locale,
      'Услышать свой голос и не торопить его.',
      'Почути власний голос і дати йому час.',
    ),
    description: lexicalText(
      pick(
        locale,
        'Начнём с дыхания и простых звуков. Запись можно переслушать в своём темпе.',
        'Почнемо з дихання та простих звуків. До запису можна повертатися у власному ритмі.',
      ),
    ),
    level: 0,
    durationLabel: pick(locale, 'Четыре недели', 'Чотири тижні'),
    status: 'comingSoon',
    episodes: [
      {
        number: 1,
        title: pick(locale, 'Первый звук', 'Перший звук'),
        summary: pick(locale, 'Знакомимся с дыханием.', 'Починаємо з дихання.'),
        body: lexicalText(
          pick(
            locale,
            'Сделай спокойный вдох. Прислушайся к себе.',
            'Вдихни спокійно. Прислухайся до себе.',
          ),
        ),
        isFreePreview: true,
        lessons: [{ title: pick(locale, 'Дыхание', 'Дихання'), duration: 420 }],
      },
    ],
    instructor: { user: refs.users },
    faqItems: refs.faqs ? [refs.faqs] : [],
    tariffs: [
      {
        name: pick(locale, 'В своём темпе', 'У своєму ритмі'),
        style: 'paper',
        status: 'available',
        prices: [
          { currency: 'RUB', amount: 150000 },
          { currency: 'UAH', amount: 65000 },
          { currency: 'EUR', amount: 1500 },
        ],
      },
    ],
    nativeCheckoutEnabled: false,
    order: index,
  }),
  courseWaitlist: (locale, index, refs) => ({
    course: refs.courses,
    email: `demo-course-${locale}-${index}@greywiese.invalid`,
    userId: refs.users,
    locale,
  }),
  courseEnrollments: (_locale, _index, refs) => ({
    user: refs.users,
    course: refs.courses,
    source: 'manual',
    grantedAt: '2026-01-01T00:00:00.000Z',
  }),
};
