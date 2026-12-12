import 'server-only';

import { plainBody } from '@/modules/forum/content-threads';

import { seedChat } from './chat';
import { seedParticipation } from './participation';
import { seedQuestions } from './questions';
import { richText } from './seed-content';
import { demoDate, demoWriter } from './writer';

import type { PostFormat, PostSeries } from '@/modules/feed/series';
import type { Payload } from 'payload';

type Example = {
  series: PostSeries;
  format: PostFormat;
  ru: [string, string, string];
  uk: [string, string, string];
  vip?: boolean;
};

const notes: Example[] = [
  {
    series: 'stories',
    format: 'personal',
    ru: [
      'Две чашки на подоконнике',
      'Вчера в сторис на секунду попал кухонный подоконник. Весь вечер вы спрашивали, для кого вторая чашка.',
      'Во второй чашке растёт мята. Сначала там стояла веточка из лимонада, потом у неё появились корни. Пересадить её всё время забываю. А теперь даже жалко.\n\nУ вас дома тоже есть вещи, которые давно живут своей жизнью?',
    ],
    uk: [
      'Два горнятка на підвіконні',
      'З усієї вчорашньої сториз вас найбільше зацікавило друге горнятко на кухні. То хто ж приходив на чай?',
      'У тому горнятку росте м’ята. Якось після лимонаду лишилася гілочка, а поки я шукала вазон, вона пустила коріння. Тепер шкода її звідти забирати.\n\nА у вас удома є речі, яким ви випадково знайшли нове призначення?',
    ],
  },
  {
    series: 'backstage',
    format: 'backstage',
    ru: [
      'Семь секунд и целый двор',
      'Пока мы снимали короткий ролик, сосед успел дважды выгулять собаку. На третий круг он пришёл с предложением.',
      '«Давайте я хоть подержу вам дверь». Так у нас появился ещё один человек за кадром.',
    ],
    uk: [
      'Сім секунд на весь двір',
      'За час знімання сусід двічі встиг вигуляти собаку. Втретє прийшов сам і запропонував допомогу.',
      '«Може, хоч двері вам потримати?» Так до знімальної групи долучилася ще одна людина.',
    ],
  },
  {
    series: 'week',
    format: 'photo',
    ru: [
      'Один кадр на каждый день',
      'Всю неделю я фотографировала одно окно напротив. В пятницу в нём появился бумажный журавлик.',
      'В субботу их было уже три. Воскресный кадр пришлось снимать с улицы, иначе вся стая не помещалась.',
    ],
    uk: [
      'Тиждень в одному вікні',
      'Щодня в той самий час я фотографувала вікно навпроти. У п’ятницю на склі з’явився паперовий журавлик.',
      'У суботу до нього приєдналися ще два. А в неділю довелося вийти надвір, щоб у кадр потрапила вся зграя.',
    ],
  },
  {
    series: 'answers',
    format: 'answers',
    ru: [
      'Куда деваются неудачные дубли?',
      'В телефоне у меня есть альбом с названием «Потом удалить». Самому старому видео в нём три года.',
      'Там мы с подругой минуту пытаемся открыть зонт в помещении. Каждый раз, когда хочется освободить память, мы пересматриваем его и оставляем.',
    ],
    uk: [
      'Де живуть невдалі дублі?',
      'У телефоні є тека «Потім видалити». Найдавнішому відео в ній уже три роки.',
      'На ньому ми з подругою намагаємося розкрити парасолю в кімнаті. Щоразу, коли бракує пам’яті, вмикаємо цей запис і лишаємо ще на рік.',
    ],
  },
  {
    series: 'fans',
    format: 'photo',
    ru: [
      'Почерк на конверте',
      'Мне прислали рисунок. А на обратной стороне конверта оказалась крошечная карта дороги до почты.',
      'Слева отмечена булочная, у поворота — собака, которая всегда спит у ступенек. Теперь рисунок и конверт стоят рядом.',
    ],
    uk: [
      'На звороті конверта',
      'Разом із малюнком я отримала маленьку мапу. Її намалювали просто на конверті дорогою до пошти.',
      'Зліва пекарня, за рогом пес, що спить на сходах. Тепер конверт стоїть на полиці поруч із малюнком.',
    ],
  },
  {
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
  },
  {
    series: 'archive',
    format: 'video',
    vip: true,
    ru: [
      'Первая запись с той камеры',
      'Нашлась старая карта памяти. На ней сохранилась минута до начала съёмки, когда мы ещё не знали, что камера включена.',
      'Слышно, как мы договариваемся, кто первым поздоровается. Обе молчим, а потом начинаем говорить одновременно.',
    ],
    uk: [
      'Перший запис на стару камеру',
      'На давній картці пам’яті збереглася хвилина перед зніманням. Тоді ніхто й гадки не мав, що камера вже працює.',
      'Ми намагаємося домовитися, хто привітається першим. Спершу мовчимо, а потім заговорюємо разом.',
    ],
  },
];

const clips = [
  {
    ru: [
      'Куда мы всё-таки пошли',
      'Спросила у вас, куда свернуть на первом перекрёстке. К концу прогулки мы трижды обошли один и тот же дом.',
      'На четвёртом круге вышла хозяйка кофейни. «Вы нас ищете?» Теперь думаю, что да.',
    ],
    uk: [
      'Куди привела ваша порада',
      'На першому перехресті ви обирали, куди мені йти. Під кінець прогулянки я вже втретє опинилася біля того самого будинку.',
      'А за четвертим разом з кав’ярні вийшла власниця. «Ви, мабуть, до нас?» Схоже, що так.',
    ],
  },
  {
    ru: [
      'Камера осталась на столе',
      'Показываю, что видно из кухни, пока все во дворе пытаются снять семь секунд видео.',
      'Вот мой локоть. Вот дверь. А это сосед, который решил её подержать. Теперь вы знаете всю съёмочную группу.',
    ],
    uk: [
      'Камеру залишили на столі',
      'Поки ми надворі знімали сім секунд відео, на кухні тривало своє кіно.',
      'У кадрі мій лікоть, далі двері. А ось і сусід, що зголосився їх потримати. Тепер ви знайомі з усією командою.',
    ],
  },
  {
    ru: [
      'Что в коробке из-под обуви',
      'Мы с подругой нашли письма, которые писали друг другу за одной партой.',
      'Читаю первое. «Скажи, когда будешь готова». Второе. «К чему?» А третьего листочка в коробке нет.',
    ],
    uk: [
      'Що зберігає коробка від взуття',
      'Знайшли з подругою записки зі школи. Сиділи ж за однією партою, а листувалися цілими уроками.',
      'На першому аркушику написано «Скажи, коли будеш готова». На другому «До чого?» Третього в коробці немає.',
    ],
  },
] as const;

export async function seedFanBlog(payload: Payload) {
  const {
    docs: [artist],
  } = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { demo: { equals: true }, roles: { contains: 'artist' }, deletedAt: { exists: false } },
  });
  if (!artist) throw new Error('A fictional artist account is required.');
  const active = await payload.count({
    collection: 'posts',
    trash: true,
    overrideAccess: true,
    where: { demo: { not_equals: true } },
  });
  const writer = demoWriter(payload, artist);
  const now = Date.now();
  if (!active.totalDocs) {
    for (const [index, note] of notes.entries()) {
      const slug = 'demo-blog-' + note.series;
      const existing = await payload.count({
        collection: 'posts',
        overrideAccess: true,
        locale: 'ru',
        trash: true,
        where: { slug: { equals: slug } },
      });
      if (existing.totalDocs) continue;
      await writer.bilingual('posts', (locale) => {
        const [title, excerpt, body] = note[locale];
        return {
          slug,
          title,
          excerpt,
          body: richText(body),
          format: note.format,
          series: note.series,
          pinned: index === 0,
          minLevel: note.vip ? 1 : 0,
          author: artist.id,
          publishedAt: demoDate(now, (index + 1) / 5),
        };
      });
    }
  }
  const realVideos = await payload.count({
    collection: 'videos',
    trash: true,
    overrideAccess: true,
    where: { demo: { not_equals: true } },
  });
  if (!realVideos.totalDocs) {
    for (const [index, clip] of clips.entries()) {
      const slug = 'demo-vlog-' + (index + 1);
      const existing = await payload.count({
        collection: 'videos',
        trash: true,
        locale: 'ru',
        overrideAccess: true,
        where: { slug: { equals: slug } },
      });
      if (!existing.totalDocs)
        await writer.bilingual('videos', (locale) => {
          const [title, description, transcript] = clip[locale];
          return {
            slug,
            title,
            description,
            transcript: richText(transcript),
            provider: 'youtube',
            externalId: 'demo-placeholder-vlog-' + index,
            publishedAt: demoDate(now, (index + 1) / 4),
          };
        });
    }
  }
  if (!active.totalDocs) {
    const [post] = (
      await payload.find({
        collection: 'posts',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          demo: { equals: true },
          slug: { equals: 'demo-blog-stories' },
          _status: { equals: 'published' },
          minLevel: { equals: 0 },
        },
      })
    ).docs;
    const [category] = (
      await payload.find({
        collection: 'forumCategories',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { slug: { equals: 'news' }, _status: { equals: 'published' } },
      })
    ).docs;
    if (post && category) {
      const linked = await payload.count({
        collection: 'threads',
        overrideAccess: true,
        trash: true,
        where: { linkedCollection: { equals: 'posts' }, linkedId: { equals: post.id } },
      });
      if (!linked.totalDocs) {
        const opening = 'Какие вещи у вас дома случайно нашли вторую жизнь?';
        await writer.create('threads', {
          category: category.id,
          author: artist.id,
          title: post.title,
          markdown: opening,
          body: plainBody(opening),
          language: 'ru',
          status: 'visible',
          isOfficial: true,
          linkedCollection: 'posts',
          linkedId: post.id,
          linkedPublished: true,
          lastPostAt: post.publishedAt,
        });
      }
    }
  }
  await seedParticipation(payload);
  await seedQuestions(payload);
  await seedChat(payload);
}
