import type { FanUpload } from '@/payload-types';

// Each seeded author contributed one video. The two editions borrowed
// different forum titles for captions. Leave any later edits untouched.
const frames = [
  {
    author: 'mira.slow',
    originals: ['Можно просто побыть рядом', 'От жёлтого халата до снега за один день'],
    posterUrl: '/demo-frames/paris.webp',
    caption: 'Париж из окна на кухне',
    alt: {
      ru: 'Эйфелева башня над крышами Парижа на закате',
      uk: 'За вікном над паризькими дахами видніється Ейфелева вежа',
    },
  },
  {
    author: 'apple.clay',
    originals: [
      'Какой набросок хочется разобрать подробнее?',
      '«Вернулись в Париж». Кто выбирает фото для обложки?',
    ],
    posterUrl: '/demo-frames/coast.webp',
    caption: 'Тут видно дно даже с тропинки',
    alt: {
      ru: 'Красная лодка на прозрачной воде у белых скал',
      uk: 'Біля скелястого берега на воді гойдається червоний човен',
    },
  },
  {
    author: 'zoemakes',
    originals: ['Что вас сегодня рассмешило?', 'Мой вариант «Ничего лишнего» на выходных'],
    posterUrl: '/demo-frames/concert.webp',
    caption: 'Как мы пели с последнего ряда',
    alt: {
      ru: 'Зритель снимает гитариста в луче прожектора',
      uk: 'Над головами глядачів видно телефон, а на сцені грає гітарист',
    },
  },
  {
    author: 'tiny.page',
    originals: ['Бумажная открытка добралась до итогов', 'Два «Добрых утра» в одном рисунке'],
    posterUrl: '/demo-frames/tulips.webp',
    caption: 'За хлебом выехала вообще-то',
    alt: {
      ru: 'Букет розовых и жёлтых тюльпанов в корзине велосипеда',
      uk: 'З велосипедного кошика визирають різнобарвні тюльпани',
    },
  },
  {
    author: 'diarydays',
    originals: ['Какой вопрос вы бы оставили к разбору?', 'Вопрос Серёже про съёмки в Японии'],
    posterUrl: '/demo-frames/mountains.webp',
    caption: 'Успела снять наш поезд',
    alt: {
      ru: 'Жёлтый поезд огибает склон у заснеженных вершин',
      uk: 'Поміж ялин під сніжними вершинами їде жовтий потяг',
    },
  },
];

export function demoFanFrame(
  upload: Pick<
    FanUpload,
    'demo' | 'kind' | 'status' | 'processingStatus' | 'externalUrl' | 'caption'
  >,
  nickname: string,
) {
  if (
    !upload.demo ||
    upload.kind !== 'video' ||
    upload.status !== 'approved' ||
    upload.processingStatus !== 'ready' ||
    upload.externalUrl
  )
    return;
  return frames.find(
    (frame) => frame.author === nickname && frame.originals.includes(upload.caption ?? ''),
  );
}
