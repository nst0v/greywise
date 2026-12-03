import { describe, expect, it } from 'vitest';

import { toPublicContent } from '@/modules/public-content/service';

import { contentJsonLd } from './content';

describe('content structured data', () => {
  it('emits concrete types without private originals or unsafe script delimiters', () => {
    const doc = toPublicContent(
      {
        id: 1,
        title: '</script>Песня',
        slug: 'song',
        duration: 30,
        minLevel: 1,
        audio: { url: 'https://private.invalid/original.wav' },
        album: { id: 2, title: 'Альбом', slug: 'album' },
      },
      'tracks',
      'ru',
    );
    const serialized = contentJsonLd(doc);
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('private.invalid');
    expect(JSON.parse(serialized)).toMatchObject({
      '@type': 'MusicRecording',
      duration: 'PT30S',
      isAccessibleForFree: false,
    });
  });
  it('retains explicit course currencies and sold-out states', () => {
    const doc = toPublicContent(
      {
        id: 1,
        title: 'Голос',
        slug: 'voice',
        status: 'soldOut',
        tariffs: [
          {
            name: 'В своём темпе',
            status: 'soldOut',
            prices: [{ currency: 'UAH', amount: 15000 }],
          },
        ],
      },
      'courses',
      'uk',
    );
    expect(JSON.parse(contentJsonLd(doc))).toMatchObject({
      '@type': 'Course',
      offers: [{ priceCurrency: 'UAH', price: 150, availability: 'https://schema.org/SoldOut' }],
    });
  });
});
