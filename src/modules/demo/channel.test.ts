import { describe, expect, it, vi } from 'vitest';

import { lexicalText, record, rows } from '@/modules/public-content/sanitize';
import { toPublicContent } from '@/modules/public-content/service';

import { demoClipUrl, demoEpisode } from './channel';
import { conversations } from './channel-comments';
import { archiveStories, channelPost, journalNotes, notebook } from './channel-posts';
import { chatReply } from './fan-posts.ru';
import { ruThreads } from './forum.ru';
import { moreThreads } from './more-threads.ru';

vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));
vi.mock('@/modules/access/viewer', () => ({ getContentViewer: vi.fn() }));

const now = Date.UTC(2026, 11, 14);
const posts = [...journalNotes, ...notebook];
const threads = [...ruThreads, ...moreThreads];
const legacy = /чашк|горнят|журавлик|демотрек|демодневник|демонстраційн/iu;

// Details from the titles and covers, independent of the order in the live feed.
const subjects = new Map<string, RegExp>([
  ['vQrJolfitRY', /париж/iu],
  ['j_YNamRisG8', /[эе]рмес/iu],
  ['JtQBF0oqIZY', /суббот|субот/iu],
  ['4jWdceCWpaY', /снег|сніг|5 дней/iu],
  ['xr5R1Wzyipg', /свадьб|весіл/iu],
  ['a8azTh4NkEM', /япон/iu],
  ['wLF-4hhwL9o', /распаков|розпак/iu],
  ['qKKhtjTrAp8', /свадеб|весіл/iu],
  ['NFuc8vYLmnk', /матве|матві/iu],
  ['ao2r6vvA6_k', /танц|танок|вайб сегодняшнего вечера/iu],
  ['V7TVR4cu4SY', /утро|ранку/iu],
  ['s3J3ifLnPI0', /спа/iu],
  ['j6yFPDSKeTM', /халат|6 дней/iu],
  ['z4-XWyXrOvg', /луковиц|цибулин|ужин/iu],
  ['N-HOgiBNEiw', /париж|париз/iu],
  ['B_fni7niGPc', /сервис|сервіс/iu],
  ['aFeKAgtsitA', /гучч/iu],
  ['4aZ5owyANRA', /вокзал/iu],
  ['DZ1PEZa-3Ak', /диор|діор/iu],
  ['6CJlKMA9dg4', /риг|ризі/iu],
  ['-844P-ks_as', /магазин|крамниц/iu],
  ['42tM2vZjBrc', /сосиск/iu],
  ['nhn6d9Q1Aa0', /ёлк|ялин/iu],
  ['gKeQPMZC0b8', /золот/iu],
  ['FukDYU5q9kY', /рождеств|різдв/iu],
  ['iGXIxmHhDvU', /япон/iu],
  ['ANn0oM3eWuc', /кимоно|кімоно/iu],
  ['BoY6Fes7GTw', /дайкон|голодные/iu],
  ['EhwMukXESbs', /суши|суші/iu],
  ['m87CFUnYF_o', /токио|токіо/iu],
]);

describe('channel diary', () => {
  it('pairs each bilingual story with a different known upload and publication time', () => {
    expect(posts).toHaveLength(30);
    expect(new Set(posts.map(({ slug }) => demoEpisode(slug)?.id))).toEqual(
      new Set(subjects.keys()),
    );
    expect(new Set(posts.map(({ slug }) => demoEpisode(slug)?.daysAgo)).size).toBe(posts.length);
    for (const locale of ['ru', 'uk'] as const) {
      expect(new Set(posts.map((p) => p[locale][0])).size).toBe(posts.length);
      expect(new Set(posts.map((p) => p[locale][1])).size).toBe(posts.length);
    }
  });

  it.each(posts)(
    'keeps the subject, localized cover and durable link together for $slug',
    (post) => {
      const source = demoEpisode(post.slug);
      if (!source) throw new Error(post.slug);
      const subject = subjects.get(source.id);
      if (!subject) throw new Error(source.id);
      expect(post.ru[2]).not.toBe(post.uk[2]);
      for (const locale of ['ru', 'uk'] as const) {
        const copy = post[locale].join(' ');
        expect(copy).toMatch(subject);
        expect(copy).not.toMatch(legacy);
        expect(copy).not.toMatch(locale === 'ru' ? /[іїєґ]/iu : /[ыэъё]/iu);
        const data = channelPost(post, locale, now);
        expect(Date.parse(data.publishedAt)).toBeLessThan(now);
        const content = toPublicContent({ ...data, demo: true }, 'posts', locale);
        expect(content.cover).toMatchObject({
          src: 'https://i.ytimg.com/vi/' + source.id + '/maxresdefault.jpg',
          fallbackSrc: 'https://i.ytimg.com/vi/' + source.id + '/hqdefault.jpg',
          alt: post[locale][0],
        });
        expect(lexicalText(content.body)).toBe(post[locale][2].replaceAll('\n\n', ' '));
        expect(rows(record(record(content.body).root).children).at(-1)).toMatchObject({
          fields: {
            blockType: 'embed',
            url: 'https://www.youtube.com/watch?v=' + source.id,
            title: locale === 'ru' ? 'Смотреть на YouTube' : 'Переглянути на YouTube',
          },
        });
      }
    },
  );

  it('respects the CMS cover and never infers a video for an unmarked or unknown post', () => {
    const post = { slug: 'demo-blog-stories', title: 'Париж' };
    const cover = { id: 8, filename: 'custom.webp', alt: 'Фото' };
    expect(toPublicContent({ ...post, demo: true, cover }, 'posts', 'ru').cover?.src).toBe(
      '/api/media/file/custom.webp',
    );
    expect(toPublicContent(post, 'posts', 'ru').cover).toBeUndefined();
    expect(toPublicContent({ ...post, demo: false }, 'posts', 'ru').cover).toBeUndefined();
    for (const slug of ['constructor', '__proto__', 'demo-channel-unknown']) {
      expect(demoEpisode(slug)).toBeUndefined();
      expect(toPublicContent({ demo: true, slug }, 'posts', 'ru').cover).toBeUndefined();
    }
  });

  it('limits the archive story and embed to entitled readers', () => {
    const vip = journalNotes.find((p) => p.vip);
    if (!vip) throw new Error('Missing VIP diary entry');
    const data = { ...channelPost(vip, 'uk', now), demo: true, minLevel: 1 };
    expect(toPublicContent(data, 'posts', 'uk').body).toBeUndefined();
    expect(toPublicContent(data, 'posts', 'uk', 0, 3).body).toBeUndefined();
    const member = toPublicContent(data, 'posts', 'uk', 1, 3);
    expect(member.gate).toBe('granted');
    expect(JSON.stringify(member.body)).toContain('https://www.youtube.com/watch?v=wLF-4hhwL9o');
  });
});

describe('conversations under channel stories', () => {
  it('matches each discussion to its public story, including the two original comment threads', () => {
    const slugs = [
      'demo-blog-stories',
      'demo-blog-week',
      ...archiveStories.map((p) => 'demo-channel-' + p.key),
    ];
    expect(conversations).toHaveLength(17);
    expect(new Set(conversations.map((c) => c.slug))).toEqual(new Set(slugs));
    for (const conversation of conversations) {
      const note = journalNotes.find((p) => p.slug === conversation.slug);
      expect(note?.ru[0]).toBe(conversation.title);
      expect(note?.vip).toBeFalsy();
      expect(conversation.messages.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps the shared discussions in Russian with distinct replies and no leftover cup story', () => {
    const replies = [
      ...threads.flatMap((t) => t[3].split(' | ')),
      ...conversations.flatMap((c) => c.messages),
    ];
    expect(new Set(replies).size).toBe(replies.length);
    const fanCopy = JSON.stringify([threads, conversations, chatReply]);
    expect(fanCopy).not.toMatch(/[іїєґ]/iu);
    expect(fanCopy).not.toMatch(legacy);
    for (const [, title, opening] of threads) {
      const subject = title + ' ' + opening;
      expect(
        [...subjects.values()].some((cue) => cue.test(subject)),
        title,
      ).toBe(true);
    }
  });

  it('points clip discussions to their own episodes and rejects unrelated IDs', () => {
    const clips = threads.filter(([category]) => category === 'clips');
    expect(clips).toHaveLength(5);
    for (const [i, id] of [
      'vQrJolfitRY',
      'z4-XWyXrOvg',
      'xr5R1Wzyipg',
      'j_YNamRisG8',
      'JtQBF0oqIZY',
    ].entries()) {
      const clip = clips[i];
      const subject = subjects.get(id);
      if (!clip || !subject) throw new Error(id);
      expect(clip[1] + ' ' + clip[2]).toMatch(subject);
      expect(demoClipUrl('demo-placeholder-' + (i + 1))).toBe(
        'https://www.youtube.com/watch?v=' + id,
      );
    }
    for (const id of ['demo-placeholder-6', 'demo-placeholder-1?x', 'vQrJolfitRY', '']) {
      expect(demoClipUrl(id)).toBeUndefined();
    }
  });
});
