import 'server-only';

import { channelPost, journalNotes, richText } from './channel-posts';
import { seedChat } from './chat';
import { seedParticipation } from './participation';
import { blogPhotos, clipPhoto } from './photo-catalog';
import { seedPostConversations } from './post-comments';
import { seedQuestions } from './questions';
import { demoDate, demoWriter } from './writer';

import type { Payload, PayloadRequest } from 'payload';

export const clips = [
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

export async function demoAuthor(payload: Payload, req?: PayloadRequest) {
  const {
    docs: [artist],
  } = await payload.find({
    collection: 'users',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { demo: { equals: true }, roles: { contains: 'artist' }, deletedAt: { exists: false } },
  });
  if (!artist) throw new Error('A fictional artist account is required.');
  return artist;
}

export async function addJournalNotes(
  payload: Payload,
  now: number,
  req?: PayloadRequest,
  entries = journalNotes,
) {
  const artist = await demoAuthor(payload, req);
  const read = { req, collection: 'posts', trash: true, overrideAccess: true } as const;
  const active = await payload.count({ ...read, where: { demo: { not_equals: true } } });
  if (active.totalDocs) return 0;
  const writer = demoWriter(payload, artist, req);
  const slugs = entries.map((note) => note.slug);
  const existing = await payload.find({
    ...read,
    locale: 'ru',
    depth: 0,
    limit: slugs.length,
    select: { slug: true },
    where: { slug: { in: slugs } },
  });
  if (existing.hasNextPage) throw new Error('Conflicting demo journal slugs');
  const used = new Set(existing.docs.map((doc) => doc.slug));
  let created = 0;
  for (const note of entries) {
    if (used.has(note.slug)) continue;
    await writer.bilingual('posts', (locale) => ({
      ...channelPost(note, locale, now),
      format: note.format,
      series: note.series,
      pinned: note.slug === 'demo-blog-stories',
      minLevel: note.vip ? 1 : 0,
      author: artist.id,
    }));
    created++;
  }
  return created;
}

export async function seedFanBlog(payload: Payload) {
  const now = Date.now();
  await addJournalNotes(payload, now);
  const writer = demoWriter(payload, await demoAuthor(payload));
  const photos = await blogPhotos(payload);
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
            poster: clipPhoto(photos, index),
            provider: 'youtube',
            externalId: 'demo-placeholder-vlog-' + index,
            publishedAt: demoDate(now, (index + 1) / 4),
          };
        });
    }
  }
  await seedPostConversations(payload);
  await seedParticipation(payload);
  await seedQuestions(payload);
  await seedChat(payload);
}
