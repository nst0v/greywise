import { describe, expect, it, vi } from 'vitest';

import { checkoutUrl, eventGoogleUrl, tableOfContents } from './editorial';
import { contentPath, resolveContentRoute } from './paths';
import {
  contentTariffs,
  editorialBlocks,
  editorialDocument,
  publicHref,
  publicImage,
} from './sanitize';

vi.mock('next/cache', () => ({ unstable_cache: (callback: () => Promise<unknown>) => callback }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));
vi.mock('@/modules/access/viewer', () => ({ getContentViewer: vi.fn() }));

const body = {
  root: {
    type: 'root',
    children: [
      { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'Тихий голос' }] },
      { type: 'paragraph', children: [{ type: 'text', text: 'Текст' }] },
    ],
  },
};

describe('public content boundaries', () => {
  it('projects the same paragraph replies for course FAQs and editable chat blocks', async () => {
    const { toPublicContent } = await import('./service');
    const answer = {
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Відкрий ' },
              {
                type: 'link',
                fields: { url: 'javascript:alert(1)' },
                children: [{ type: 'text', text: 'запис', format: 1 }],
              },
              { type: 'text', text: '.' },
              { type: 'linebreak' },
              { type: 'text', text: 'Почни з приспіву.' },
            ],
          },
          { type: 'paragraph', children: [] },
          { type: 'upload', value: { text: 'private-original' } },
          { type: 'paragraph', children: [{ type: 'text', text: 'Далі спробуй куплет.' }] },
        ],
      },
    };
    const items = [{ question: ' Як почати? ', answer }];
    const expected = [
      {
        question: 'Як почати?',
        answer: 'Відкрий запис.\nПочни з приспіву.\n\nДалі спробуй куплет.',
      },
    ];
    expect(toPublicContent({ faqItems: items }, 'courses', 'uk').faqs).toEqual(expected);
    expect(editorialBlocks([{ blockType: 'chatFAQ', items }])).toEqual([
      { blockType: 'chatFAQ', items: expected },
    ]);
  });
  it('skips unresolved FAQ relations and missing translations without empty replies', () => {
    const items = [
      null,
      42,
      { question: '  ', answer: body },
      { question: 'Когда?', answer: null },
      { question: 'Где?', answer: { root: { children: [{ type: 'text', text: '  ' }] } } },
    ];
    expect(editorialBlocks([{ blockType: 'chatFAQ', items }])).toEqual([
      { blockType: 'chatFAQ', items: [] },
    ]);
  });
  it('projects tariff artwork through the public image boundary', () => {
    const tariffs = contentTariffs([
      { name: 'Paper', photo: { id: 1, filename: 'cover.webp', alt: 'Paper' } },
      { name: 'Private', photo: { id: 2, url: '/api/privateMedia/file/secret.webp' } },
    ]);
    expect(tariffs[0]?.photo?.src).toContain('cover.webp');
    expect(tariffs[1]?.photo).toBeUndefined();
  });
  it('resolves actual localized slugs, categories and lesson numbers', () => {
    expect(resolveContentRoute(['music', 'novyi-albom', 'pisnia'])).toEqual({
      collection: 'tracks',
      album: 'novyi-albom',
      slug: 'pisnia',
    });
    expect(resolveContentRoute(['journal', 'category', 'istorii'])).toEqual({
      collection: 'posts',
      query: { category: 'istorii' },
    });
    expect(resolveContentRoute(['learn', 'kurs', '2'])).toEqual({
      collection: 'courses',
      slug: 'kurs',
      episode: 2,
    });
    expect(resolveContentRoute(['music', 'album', 'track', 'extra'])).toBeNull();
    expect(contentPath('tracks', 'пісня', 'альбом')).toBe(
      `/music/${encodeURIComponent('альбом')}/${encodeURIComponent('пісня')}`,
    );
  });
  it('builds stable heading anchors and refuses dangerous links', () => {
    expect(tableOfContents(body)).toEqual([
      { title: 'Тихий голос', id: 'тихий-голос-0', level: 'h2' },
    ]);
    for (const href of ['javascript:alert(1)', '//host.invalid', '/\\evil', 'data:text/html,test'])
      expect(publicHref(href)).toBeUndefined();
    expect(publicHref('https://example.invalid/course')).toBe('https://example.invalid/course');
    expect(
      publicImage({ id: 1, filename: 'secret.jpg', url: '/api/privateMedia/file/secret.jpg' }),
    ).toBeUndefined();
    expect(
      publicImage({ id: 1, filename: 'cover.png', alt: 'Свет', focalX: 25, focalY: 60 }),
    ).toMatchObject({ focalPoint: { x: 25, y: 60 } });
    expect(
      publicImage({ id: 1, filename: 'legacy.png', focalX: 25, focalY: null }),
    ).not.toHaveProperty('focalPoint');
  });
  it('projects rich text and custom blocks without embedded private file records', () => {
    const secret = {
      id: 999,
      filename: 'private-original.jpg',
      url: 'https://bucket.invalid/private-original.jpg',
      collection: 'privateMedia',
    };
    const source = {
      root: {
        type: 'root',
        children: [
          { type: 'upload', relationTo: 'privateMedia', value: secret },
          {
            type: 'block',
            fields: {
              blockType: 'videoEmbed',
              video: { id: 5, slug: 'clip', file: secret, minLevel: 5 },
            },
          },
          {
            type: 'link',
            fields: { url: 'javascript:alert(1)' },
            children: [{ type: 'text', text: 'test' }],
          },
        ],
      },
    };
    const output = JSON.stringify(editorialDocument(source));
    expect(output).not.toContain('private-original');
    expect(output).not.toContain('bucket.invalid');
    expect(output).not.toContain('javascript:');
    expect(output).toContain('clip');
    expect(
      editorialBlocks([{ blockType: 'callout', title: 'Рядом', text: 'Текст', secret }]),
    ).toEqual([{ blockType: 'callout', title: 'Рядом', text: 'Текст' }]);
  });
  it('sets explicit attribution and preserves an existing external checkout query', () => {
    const result = checkoutUrl(
      'https://example.invalid/checkout?product=1',
      'voice',
      'close',
      'uk',
    );
    expect(result && new URL(result).searchParams.get('product')).toBe('1');
    expect(result && new URL(result).searchParams.get('utm_campaign')).toBe('voice');
    expect(checkoutUrl('javascript:alert(1)', 'x', 'y', 'ru')).toBeUndefined();
    expect(
      eventGoogleUrl({ title: 'Встреча', startsAt: '2026-12-25T18:00:00Z', description: 'Музыка' }),
    ).toContain('20261225T180000Z');
  });
  it('never sends locked body, external IDs or original file fields to React', async () => {
    const { toPublicContent } = await import('./service');
    const source = {
      id: 1,
      title: 'Клип',
      slug: 'clip',
      minLevel: 2,
      provider: 'youtube',
      externalId: 'secret-code',
      file: { url: 'https://bucket.invalid/video.mp4', filename: 'video.mp4' },
      body,
      layout: [
        { blockType: 'videoEmbed', video: { file: { url: 'https://bucket.invalid/second.mp4' } } },
      ],
    };
    for (const [id, level, gate] of [
      [undefined, 0, 'teaser'],
      [2, 0, 'upsell'],
      [3, 1, 'upsell'],
    ] as const) {
      const doc = toPublicContent(source, 'videos', 'ru', level, id);
      expect(doc.gate).toBe(gate);
      const encoded = JSON.stringify(doc);
      for (const secret of ['secret-code', 'Тихий голос', 'bucket.invalid', 'video.mp4'])
        expect(encoded).not.toContain(secret);
    }
    expect(toPublicContent(source, 'videos', 'ru', 2, 3).externalId).toBe('secret-code');
    expect(
      toPublicContent(
        { ...source, minLevel: 0, album: { id: 9, minLevel: 4, slug: 'vip' } },
        'tracks',
        'uk',
        2,
        3,
      ).gate,
    ).toBe('upsell');
  });
});
