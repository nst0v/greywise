import 'server-only';

import { PutObjectCommand } from '@aws-sdk/client-s3';
import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { fanCities } from '@/modules/fan-creations/cities';
import { plainBody } from '@/modules/forum/content-threads';

import { placeholderVideo } from './assets';
import { wallPosts } from './fan-posts.ru';
import { ruThreads } from './forum.ru';
import { moreThreads } from './more-threads.ru';
import { fanIdentity, replyPersona } from './personas';
import { fanPhotoCaption } from './photos';
import { demoTexts } from './seed-accounts';
import { at, demoContext, demoDate } from './writer';

import type { DemoAccounts } from './seed-accounts';
import type { DemoContent } from './seed-content';
import type { DemoWriter } from './writer';
import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

// Keep the original groups of authors. Both groups now write in Russian.
export const demoThreads = [
  ...ruThreads.map((thread) => ({ locale: 'ru' as const, thread })),
  ...moreThreads.map((thread) => ({ locale: 'uk' as const, thread })),
];

export async function seedCommunity(
  payload: Payload,
  writer: DemoWriter,
  accounts: DemoAccounts,
  content: DemoContent,
  batch: string,
  now: number,
) {
  const badge = await writer.bilingual('badges', (locale) => ({
    code: `demo-paper-moon-${batch}`,
    title: demoTexts[locale].winnerBadge,
    description: demoTexts[locale].winnerBadgeNote,
    rarity: 'rare',
    criteria: { type: 'manual' },
    isActive: true,
    icon: at(content.art, 30),
  }));
  const contests: number[] = [];
  for (let index = 0; index < 2; index++) {
    const contest = await writer.bilingual('contests', (locale) => ({
      title: at(demoTexts[locale].contestTitles, index),
      slug: `demo-paper-${index + 1}`,
      rules: plainBody(demoTexts[locale].contestRules),
      prize: demoTexts[locale].prize,
      ...(index ? { artistComment: demoTexts[locale].winnerComment } : {}),
      startsAt: demoDate(now, index ? 25 : 10),
      endsAt: demoDate(now, index ? 16 : 1),
      votingStartsAt: demoDate(now, index ? 16 : 1),
      votingEndsAt: demoDate(now, index ? 12 : -7),
      hideVoteCounts: false,
      status: 'voting',
      winnerBadge: badge.id,
      publishedAt: demoDate(now, index ? 25 : 10),
    }));
    contests.push(contest.id);
  }
  const motion = await placeholderVideo();
  const activeEntries: number[] = [];
  const pastEntries: number[] = [];
  const uploadIds: number[] = [];
  const entries: { id: number; author: number }[] = [];
  const videoCursor = { ru: 0, uk: 0 };
  const wallCursor = { ru: 0, uk: 0 };
  let textCursor = 0;
  for (let index = 0; index < 100; index++) {
    const video = index < 40;
    const wallIndex = index - 40;
    const cityIndex = video
      ? index % 15
      : wallIndex < 45
        ? 15 + Math.floor(wallIndex / 3)
        : wallIndex - 45;
    const city = at(fanCities, cityIndex);
    const authorIndex = video
      ? cityIndex + 30 * Math.floor(index / 15)
      : wallIndex < 45
        ? cityIndex + 30 * (wallIndex % 3)
        : cityIndex + 90;
    const author = at(accounts.fans, authorIndex);
    const locale: Locale = author.locale;
    const copy = demoTexts.ru;
    const kind = video ? 'video' : wallIndex % 4 === 0 ? 'text' : 'image';
    const contestIndex = !video && wallIndex < 12 ? 0 : !video && wallIndex < 18 ? 1 : undefined;
    const captions = [
      ...copy.wallCaptions,
      ...copy.captions,
      ...copy.posts.map((post) => post[3]),
      ...copy.reelTitles,
      ...copy.news.map((news) => news[0]),
    ];
    const texts = [
      ...copy.wallTexts,
      ...copy.posts.map((post) => post[2].split('\n\n')[0] ?? post[2]),
    ];
    const [caption, textBody] = video
      ? [
          at(
            demoThreads.filter((entry) => entry.locale === locale),
            videoCursor[locale]++,
          ).thread[1],
        ]
      : locale === 'uk'
        ? at(wallPosts, wallCursor.uk++)
        : [at(captions, wallCursor.ru++), kind === 'text' ? at(texts, textCursor++) : undefined];
    if (!caption || (kind === 'text') !== Boolean(textBody))
      throw new Error('Missing demo wall copy');
    const prefix = `fans/processed/demo-${batch}/${index}`;
    const imageKey = `${prefix}/paper.webp`;
    const videoKey = `${prefix}/motion.mp4`;
    const data = await writer.create('fanUploads', {
      author: author.id,
      kind,
      source: video && index % 2 === 0 ? 'fanCam' : 'upload',
      caption: kind === 'image' ? fanPhotoCaption(index, 'ru', caption) : caption,
      ...(kind === 'text'
        ? { textBody }
        : {
            originalKey: video ? videoKey : imageKey,
            processedKey: video ? videoKey : imageKey,
            posterKey: imageKey,
            variants: video ? {} : { '320': imageKey, '800': imageKey, '1600': imageKey },
            poster: at(content.art, index),
            ...(video ? { durationSec: 8 } : {}),
          }),
      rightsConfirmed: true,
      isAdult: false,
      cityOptIn: true,
      shareAttribution: true,
      city: city.id,
      countryCode: 'ZZ',
      language: 'ru',
      status: 'approved',
      processingStatus: 'ready',
      approvedAt: demoDate(now, contestIndex === 1 ? 18 : 0.25 + (index % 8) / 4),
      createdAt: demoDate(now, contestIndex === 1 ? 19 : 3 + (index % 8) / 4),
      contest: contestIndex === undefined ? undefined : at(contests, contestIndex),
      linkedEvent: at(content.events, index),
      linkedTrack: at(content.tracks, index),
      isFanVideoOfTheWeek: index === 0,
    });
    // Create the marked record before its objects, so interrupted runs remain purgeable.
    if (kind !== 'text') {
      await getStorage().send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET_PRIVATE,
          Key: imageKey,
          Body: at(content.buffers, index),
          ContentType: 'image/webp',
          CacheControl: 'private, no-store',
        }),
      );
      if (video)
        await getStorage().send(
          new PutObjectCommand({
            Bucket: env.S3_BUCKET_PRIVATE,
            Key: videoKey,
            Body: motion,
            ContentType: 'video/mp4',
            CacheControl: 'private, no-store',
          }),
        );
    }
    uploadIds.push(data.id);
    entries.push({ id: data.id, author: author.id });
    if (contestIndex === 0) activeEntries.push(data.id);
    if (contestIndex === 1) pastEntries.push(data.id);
    const hearts = 1 + (index % 14);
    for (let reaction = 0; reaction < hearts; reaction++)
      await writer.create('reactions', {
        user: at(accounts.fans, 130 + reaction).id,
        targetCollection: 'fanUploads',
        targetId: data.id,
        type: 'heart',
      });
    await writer.counters('fan_uploads', data.id, {
      likes_count: hearts,
      views_count: hearts * 7 + (index % 11),
    });
  }
  for (let index = 0; index < 90; index++)
    await writer.create('contestVotes', {
      contest: at(contests, 0),
      upload: at(activeEntries, index % 4 === 0 ? 0 : index),
      user: at(accounts.fans, index).id,
      createdAt: demoDate(now, 0.2 + index / 200),
    });
  for (let index = 0; index < 40; index++)
    await writer.create('contestVotes', {
      contest: at(contests, 1),
      upload: at(pastEntries, index % 3 === 0 ? 0 : index),
      user: at(accounts.fans, index).id,
      createdAt: demoDate(now, 14),
    });
  const winner = at(pastEntries, 0);
  for (const locale of ['ru', 'uk'] as const)
    await payload.update({
      collection: 'contests',
      id: at(contests, 1),
      locale,
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext },
      data: {
        status: 'closed',
        winnerUpload: winner,
        artistComment: demoTexts[locale].winnerComment,
      },
    });
  const winnerAuthor = entries.find((entry) => entry.id === winner)?.author;
  if (!winnerAuthor) throw new Error('Demo winner missing');
  await writer.create('userBadges', {
    user: winnerAuthor,
    badge: badge.id,
    awardedBy: accounts.artist.id,
    awardedAt: demoDate(now, 12),
    sourceKey: `demo:${batch}:winner`,
  });
  const categories = await payload.find({
    collection: 'forumCategories',
    locale: 'ru',
    overrideAccess: true,
    depth: 0,
    limit: 10,
    sort: 'sort',
  });
  const voicesByAuthor = new Map(
    accounts.fans.map((fan, index) => [fan.id, fanIdentity(index).persona]),
  );
  const threadIds: number[] = [];
  let linkedVideos = 0;
  let linkedPosts = 0;
  for (const [index, { locale, thread }] of demoThreads.entries()) {
    const [categorySlug, title, opening, replies] = thread;
    const category = categories.docs.find((entry) => entry.slug === categorySlug);
    if (!category) throw new Error(`Missing system forum category: ${categorySlug}`);
    const pool = accounts.fans.filter(
      (fan) => fan.locale === locale && (!category.isVipOnly || fan.roles.includes('vip')),
    );
    const author = index === 0 ? accounts.artist : at(pool, index);
    const linkedCollection =
      categorySlug === 'clips' ? 'videos' : categorySlug === 'news' ? 'posts' : undefined;
    const linkedId =
      linkedCollection === 'videos'
        ? at(content.videos, linkedVideos++)
        : linkedCollection === 'posts'
          ? at(content.posts, linkedPosts++)
          : undefined;
    const age = (now - Date.parse(author.createdAt)) / 86_400_000;
    const threadAge = Math.min(age - 0.05, 1 + (index % 20) / 2);
    const createdAt = demoDate(now, threadAge);
    const doc = await writer.create('threads', {
      category: category.id,
      author: author.id,
      title,
      body: plainBody(opening),
      markdown: opening,
      language: 'ru',
      status: 'visible',
      isOfficial: index === 0,
      isPinned: index === 0,
      isVipOnly: category.isVipOnly,
      minLevel: category.isVipOnly ? 1 : 0,
      createdAt,
      lastPostAt: demoDate(now, threadAge / 4),
      linkedCollection,
      linkedId,
    });
    threadIds.push(doc.id);
    if (linkedCollection && linkedId)
      await payload.update({
        collection: linkedCollection,
        user: accounts.artist,
        id: linkedId,
        overrideAccess: true,
        depth: 0,
        context: { ...demoContext },
        data: { thread: doc.id },
      });
    let first: number | undefined;
    const replyList = replies.split(' | ');
    for (const [replyIndex, text] of replyList.entries()) {
      const persona = replyPersona(locale, index, replyIndex, category.isVipOnly ?? false, text);
      const voices = pool.filter((fan) => voicesByAuthor.get(fan.id) === persona.key);
      const responder = at(voices, index + replyIndex * 7);
      const reply = await writer.create('posts_forum', {
        thread: doc.id,
        author: responder.id,
        body: plainBody(text),
        markdown: text,
        status: 'visible',
        parent: replyIndex === 8 ? first : undefined,
        depth: replyIndex === 8 ? 1 : 0,
        createdAt: demoDate(
          now,
          Math.min(
            threadAge * (0.92 - replyIndex * (0.7 / (replyList.length - 1))),
            (now - Date.parse(responder.createdAt)) / 86_400_000 / 2,
          ),
        ),
      });
      first ??= reply.id;
      const reactions = 1 + ((index + replyIndex) % 4);
      for (let reaction = 0; reaction < reactions; reaction++)
        await writer.create('reactions', {
          user: at(pool, index + replyIndex + reaction + 3).id,
          targetCollection: 'posts_forum',
          targetId: reply.id,
          type: replyIndex === 7 ? 'laugh' : 'heart',
        });
      await writer.counters('posts_forum', reply.id, { reactions_count: reactions });
    }
    const reactions = 4 + (index % 18);
    for (let reaction = 0; reaction < reactions; reaction++)
      await writer.create('reactions', {
        user: at(pool, index + reaction + 1).id,
        targetCollection: 'threads',
        targetId: doc.id,
        type: 'heart',
      });
    await writer.counters('threads', doc.id, {
      replies_count: replyList.length,
      reactions_count: reactions,
      views_count: 80 + index * 11,
    });
    for (let subscriber = 0; subscriber < 3; subscriber++)
      await writer.create('threadSubscriptions', {
        user: at(pool, index + subscriber).id,
        thread: doc.id,
      });
    if (index < 5)
      await writer.create('reports', {
        reporter: at(pool, index + 2).id,
        targetCollection: 'threads',
        targetId: doc.id,
        reason: 'other',
        details: demoTexts[locale].reportDetails,
        status: index % 2 === 0 ? 'resolved' : 'dismissed',
        priority: 'low',
        locale,
        resolution: demoTexts[locale].resolution,
        handledBy: at(accounts.moderators, index).id,
        handledAt: demoDate(now, 0.1),
        createdAt: demoDate(now, 0.2),
      });
  }
  await payload.db.drizzle.execute(
    sql`UPDATE threads t SET last_post_at=(SELECT max(p.created_at) FROM posts_forum p WHERE p.thread_id=t.id AND p.demo=true),hot_score=coalesce(reactions_count,0)+coalesce(replies_count,0)*2 WHERE t.demo=true`,
  );
  await payload.db.drizzle.execute(
    sql`UPDATE forum_categories c SET threads_count=(SELECT count(*) FROM threads t WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL),posts_count=(SELECT count(*) FROM posts_forum p JOIN threads t ON t.id=p.thread_id WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL AND p.status='visible' AND p.deleted_at IS NULL),last_post_at=(SELECT max(last_post_at) FROM threads t WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL) WHERE c.id IN (SELECT category_id FROM threads WHERE demo=true)`,
  );
  return { contests, uploadIds, threadIds };
}
