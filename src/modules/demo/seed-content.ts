import 'server-only';

import { plainBody } from '@/modules/forum/content-threads';

import { abstractImage, silentAudio, uploadFile } from './assets';
import { demoTexts } from './seed-accounts';
import { at, demoDate } from './writer';

import type { DemoAccounts } from './seed-accounts';
import type { DemoWriter } from './writer';
import type { Payload } from 'payload';

export const demoCourseSlug = 'demo-voice-room';
export const demoPostSlug = (index: number) => `demo-notebook-${index + 1}`;
export const richText = (text: string) => ({
  ...plainBody(text),
  root: {
    ...plainBody(text).root,
    children: text.split('\n\n').flatMap((paragraph) => plainBody(paragraph).root.children),
  },
});

export async function seedContent(
  payload: Payload,
  writer: DemoWriter,
  accounts: DemoAccounts,
  batch: string,
  now: number,
) {
  const art: number[] = [];
  const buffers: Buffer[] = [];
  for (let index = 0; index < 60; index++) {
    const buffer = await abstractImage(
      index,
      index % 3 === 0 ? 900 : 720,
      index % 3 === 0 ? 720 : 900,
    );
    buffers.push(buffer);
    const media = await writer.bilingual(
      'media',
      (locale) => ({
        alt: demoTexts[locale].artAlt,
        caption: at(demoTexts[locale].captions, index),
      }),
      uploadFile(buffer, `demo-${batch}-art-${index}.webp`, 'image/webp'),
    );
    art.push(media.id);
  }
  const audio = await writer.bilingual(
    'privateMedia',
    (locale) => ({ alt: demoTexts[locale].silence }),
    uploadFile(silentAudio(), `demo-${batch}-silence.wav`, 'audio/wav'),
  );
  const albums: number[] = [];
  const tracks: number[] = [];
  for (let index = 0; index < 2; index++) {
    const album = await writer.bilingual('albums', (locale) => ({
      title: at(demoTexts[locale].albums, index),
      slug: `demo-album-${index + 1}`,
      description: at(demoTexts[locale].albumNotes, index),
      type: 'ep',
      releaseDate: demoDate(now, 45 - index * 30),
      publishedAt: demoDate(now, 45 - index * 30),
      cover: at(art, index),
      isPublished: true,
    }));
    albums.push(album.id);
    for (let position = 0; position < 6; position++) {
      const track = await writer.bilingual('tracks', (locale) => ({
        title: at(index ? demoTexts[locale].nightTracks : demoTexts[locale].tracks, position),
        slug: `demo-track-${index + 1}-${position + 1}`,
        album: album.id,
        audio: audio.id,
        duration: 8,
        position: position + 1,
        lyrics: plainBody(demoTexts[locale].silence),
        publishedAt: demoDate(now, 45 - index * 30),
      }));
      tracks.push(track.id);
      await writer.counters('tracks', track.id, { play_count: 70 + index * 43 + position * 17 });
    }
  }
  const videos: number[] = [];
  for (let index = 0; index < 8; index++) {
    const video = await writer.bilingual('videos', (locale) => ({
      title: at(demoTexts[locale].videos, index),
      slug: `demo-video-${index + 1}`,
      provider: 'youtube',
      externalId: `demo-placeholder-${index + 1}`,
      description: demoTexts[locale].videoNote,
      transcript: plainBody(demoTexts[locale].videoNote),
      poster: at(art, index + 3),
      publishedAt: demoDate(now, 2 + index * 4),
    }));
    videos.push(video.id);
  }
  for (let albumIndex = 0; albumIndex < 2; albumIndex++) {
    const album = await writer.bilingual('galleryAlbums', (locale) => ({
      title: at(demoTexts[locale].gallery, albumIndex),
      slug: `demo-gallery-${albumIndex + 1}`,
      cover: at(art, albumIndex + 8),
      publishedAt: demoDate(now, 14),
    }));
    for (let index = 0; index < 12; index++) {
      const privateFile =
        albumIndex === 1
          ? await writer.bilingual(
              'privateMedia',
              (locale) => ({ alt: demoTexts[locale].artAlt }),
              uploadFile(at(buffers, index + 24), `demo-${batch}-vip-${index}.webp`, 'image/webp'),
            )
          : null;
      await writer.bilingual('galleryItems', (locale) => ({
        album: album.id,
        photo: {
          relationTo: privateFile ? 'privateMedia' : 'media',
          value: privateFile?.id ?? at(art, index + 12),
        },
        caption: at(demoTexts[locale].captions, index),
        takenAt: demoDate(now, 20 + index),
        minLevel: albumIndex ? 1 + (index % 3) : 0,
        publishedAt: demoDate(now, 14),
      }));
    }
  }
  const events: number[] = [];
  for (let index = 0; index < 6; index++) {
    const cities = [
      { ru: 'Киев', uk: 'Київ', countryCode: 'UA', timezone: 'Europe/Kyiv' },
      { ru: 'Варшава', uk: 'Варшава', countryCode: 'PL', timezone: 'Europe/Warsaw' },
      { ru: 'Прага', uk: 'Прага', countryCode: 'CZ', timezone: 'Europe/Prague' },
    ];
    const city = at(cities, index);
    const upcoming = index < 3;
    const event = await writer.bilingual('events', (locale) => ({
      title: demoTexts[locale].eventTitle,
      slug: `demo-evening-${index + 1}`,
      city: city[locale],
      countryCode: city.countryCode,
      timezone: city.timezone,
      venue: demoTexts[locale].venue,
      description: plainBody(demoTexts[locale].eventNote),
      startsAt: demoDate(now, upcoming ? -10 - index * 12 : 5 + index * 7),
      status: upcoming ? 'scheduled' : 'completed',
      publishedAt: demoDate(now, 50),
    }));
    events.push(event.id);
    for (let attendee = 0; attendee < 12 + index * 3; attendee++)
      await writer.create('eventAttendance', {
        user: at(accounts.fans, attendee + index * 15).id,
        event: event.id,
        type: upcoming ? 'going' : 'attended',
      });
    await writer.counters('events', event.id, { going_count: upcoming ? 12 + index * 3 : 0 });
  }
  const faqs: number[] = [];
  for (let index = 0; index < 4; index++) {
    const faq = await writer.bilingual('faqs', (locale) => ({
      question: at<readonly [string, string]>(demoTexts[locale].faq, index)[0],
      answer: plainBody(at<readonly [string, string]>(demoTexts[locale].faq, index)[1]),
      group: 'courses',
      sort: index,
      publishedAt: demoDate(now, 12),
    }));
    faqs.push(faq.id);
  }
  const reels: number[] = [];
  for (let index = 0; index < 12; index++) {
    const reel = await writer.bilingual('reels', (locale) => ({
      title: at(demoTexts[locale].reelTitles, index),
      poster: at(art, index + 25),
      platform: 'instagram',
      kind: 'reel',
      url: `https://example.invalid/demo/reel/${index + 1}`,
      isFeatured: true,
      sort: index,
      publishedAt: demoDate(now, 5 + index),
    }));
    reels.push(reel.id);
    await writer.counters('reels', reel.id, { views: 180 + index * 47, likes: 12 + index * 3 });
  }
  const courses: number[] = [];
  for (let index = 0; index < 3; index++) {
    const course = await writer.bilingual('courses', (locale) => {
      const copy = demoTexts[locale];
      return {
        title: at(copy.courses, index),
        slug: index ? `demo-course-${index + 1}` : demoCourseSlug,
        promise: at(copy.coursePromises, index),
        description: plainBody(at(copy.courseDescriptions, index)),
        cover: at(art, 35 + index),
        durationLabel: at(copy.courseDurations, index),
        status: at(['available', 'soldOut', 'comingSoon'], index),
        publishedAt: demoDate(now, 12),
        order: index,
        episodes: (index === 0
          ? copy.episodes
          : index === 1
            ? copy.paperEpisodes
            : copy.letterEpisodes
        ).map((title, number) => ({
          number: number + 1,
          title,
          summary: copy.episodeSummary,
          body: plainBody(copy.episodeSummary),
          cover: at(art, 40 + number),
          isFreePreview: number === 0,
          releaseDate: demoDate(now, -number * 3),
          lessons: [{ title: copy.lesson, duration: 600 + number * 60 }],
        })),
        stats: [
          { value: index ? '3' : '9', label: copy.stats[0] },
          { value: '15', label: copy.stats[1] },
          { value: '6', label: copy.stats[2] },
        ],
        audienceChecklist: index === 0 ? copy.checklist.map((text) => ({ text })) : [],
        outcomes: copy.outcomes.map((text) => ({ text })),
        instructor: { user: accounts.artist.id, name: copy.artist, bio: copy.bio },
        faqItems: faqs,
        reels,
        tariffs: copy.tariffs.map((name, tariff) => ({
          name,
          photo: at(art, 38 + tariff),
          style: at(['paper', 'peach', 'olive'], tariff),
          status: index === 1 ? 'soldOut' : 'available',
          seatsTotal: 20,
          seatsLeft: index === 1 ? 0 : 8 - tariff * 2,
          accessAfterSeasonMonths: 6,
          features: copy.tariffFeatures.map((text, feature) => ({
            text,
            included: feature < 2 || tariff > 0,
          })),
          prices: [
            { currency: 'EUR', amount: 1900 + tariff * 1500 },
            { currency: 'RUB', amount: 150000 + tariff * 100000 },
            { currency: 'UAH', amount: 65000 + tariff * 45000 },
          ],
        })),
        schedule: {
          startDate: demoDate(now, -7),
          endDate: demoDate(now, -49),
          label: at(copy.courseDurations, index),
        },
        annotations: [{ text: copy.reelTitles[2], x: 20, y: 10, anchor: 'topLeft' }],
        nativeCheckoutEnabled: false,
      };
    });
    courses.push(course.id);
  }
  const category = await writer.bilingual('postCategories', (locale) => ({
    title: demoTexts[locale].noteTitle,
    slug: 'demo-notebook',
    publishedAt: demoDate(now, 50),
  }));
  const posts: number[] = [];
  for (let index = 0; index < 8; index++) {
    const post = await writer.bilingual('posts', (locale) => {
      const copy = demoTexts[locale];
      const [title, subtitle, text, quote] = at<readonly [string, string, string, string]>(
        copy.posts,
        index,
      );
      const body = richText(text);
      body.root.children.push(
        ...[
          { blockType: 'pullQuote', text: quote, attribution: copy.artist },
          { blockType: 'callout', title: copy.noteTitle, text: copy.noteText },
          {
            blockType: 'gallery',
            images: [at(art, index + 16), at(art, index + 17), at(art, index + 18)],
          },
          { blockType: 'courseCTA', course: at(courses, 0), buttonLabel: copy.courseButton },
        ].map((fields) => ({ type: 'block', version: 2, format: '', fields })),
      );
      return {
        title,
        subtitle,
        excerpt: subtitle,
        slug: demoPostSlug(index),
        body,
        cover: at(art, index + 5),
        author: accounts.artist.id,
        category: category.id,
        pinned: index === 0,
        publishedAt: demoDate(now, 2 + index * 5),
      };
    });
    posts.push(post.id);
  }
  for (let index = 0; index < 5; index++)
    await writer.bilingual('news', (locale) => ({
      title: at<readonly [string, string]>(demoTexts[locale].news, index)[0],
      body: plainBody(at<readonly [string, string]>(demoTexts[locale].news, index)[1]),
      slug: `demo-news-${index + 1}`,
      publishedAt: demoDate(now, 1 + index * 3),
    }));
  const productCategory = await writer.bilingual('productCategories', (locale) => ({
    title: demoTexts[locale].productCategory,
    slug: 'demo-paper-things',
    publishedAt: demoDate(now, 40),
  }));
  for (let index = 0; index < 12; index++)
    await writer.bilingual('products', (locale) => ({
      title: at(demoTexts[locale].products, index),
      slug: `demo-object-${index + 1}`,
      category: productCategory.id,
      description: plainBody(demoTexts[locale].productNote),
      shippingInfo: demoTexts[locale].shipping,
      images: [at(art, index + 20), at(art, index + 21)],
      isActive: true,
      isDrop: index < 2,
      dropAt: demoDate(now, 2),
      prices: [
        { currency: 'EUR', amount: 700 + index * 150 },
        { currency: 'RUB', amount: 45000 + index * 12000 },
        { currency: 'UAH', amount: 20000 + index * 5500 },
      ],
      variants: [
        {
          sku: `DEMO-${batch}-${index + 1}`,
          size: 'ONE SIZE',
          stock: index === 0 ? 0 : 3 + index * 2,
          reserved: 0,
          color: locale === 'ru' ? 'Бумажный' : 'Паперовий',
        },
      ],
      publishedAt: demoDate(now, 20),
    }));
  const firstCourse = at(courses, 0);
  for (let index = 0; index < 8; index++) {
    const user = at(accounts.fans, index);
    const currency = user.locale === 'uk' ? 'UAH' : 'RUB';
    await writer.create('courseEnrollments', {
      user: user.id,
      course: firstCourse,
      source: 'manual',
      grantedAt: demoDate(now, 6),
    });
    await writer.create('payments', {
      user: user.id,
      course: firstCourse,
      provider: 'fake',
      status: 'succeeded',
      currency,
      amount: currency === 'RUB' ? 150000 : 65000,
      paidAt: demoDate(now, 6),
      createdAt: demoDate(now, 6),
      idempotencyKey: `demo:${batch}:course:${index}`,
      providerPaymentId: `demo-${batch}-course-${index}`,
      payload: { demo: true, mode: 'test' },
    });
  }
  const home = await payload.count({
    collection: 'pages',
    overrideAccess: true,
    where: { key: { equals: 'home' } },
  });
  if (!home.totalDocs)
    await writer.bilingual('pages', (locale) => {
      const copy = demoTexts[locale];
      return {
        key: 'home',
        title: copy.homeTitle,
        slug: 'demo-home',
        body: plainBody(copy.homeIntro),
        publishedAt: demoDate(now, 1),
        layout: [
          {
            blockType: 'hero',
            title: copy.homeTitle,
            text: copy.homeIntro,
            buttonLabel: copy.homeListen,
            buttonPath: '/music',
          },
          { blockType: 'manifesto', title: copy.homeTogether, text: copy.homeManifesto },
          { blockType: 'statsRow', items: [] },
          { blockType: 'episodeCarousel', course: firstCourse, title: copy.homeLatest },
          { blockType: 'filmStrip', images: art.slice(0, 6) },
          {
            blockType: 'viewfinderCTA',
            title: copy.homeFanTitle,
            buttonLabel: copy.homeFanAction,
            buttonPath: '/fans',
          },
        ],
      };
    });
  return { art, buffers, albums, tracks, videos, posts, courses, reels, events, faqs };
}

export type DemoContent = Awaited<ReturnType<typeof seedContent>>;
