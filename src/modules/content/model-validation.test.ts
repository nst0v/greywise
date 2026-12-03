import { describe, expect, it } from 'vitest';

import { contentWriteSchema, validateContentWrite } from './model-validation';

import type { CollectionBeforeValidateHook } from 'payload';

const check = (
  slug: string,
  data: Record<string, unknown>,
  originalDoc?: Record<string, unknown>,
) =>
  validateContentWrite({
    collection: { slug },
    data,
    originalDoc,
    req: { i18n: { language: 'uk' } },
  } as unknown as Parameters<CollectionBeforeValidateHook>[0]);

describe('schema content validation', () => {
  it('accepts both languages and safe nested links', () => {
    expect(
      contentWriteSchema.safeParse({
        title: { ru: 'Пауза', uk: 'Пауза' },
        links: [{ url: 'https://example.invalid/song' }],
        timezone: 'Europe/Kyiv',
        countryCode: 'UA',
      }).success,
    ).toBe(true);
    expect(
      contentWriteSchema.safeParse({
        body: {
          root: {
            children: [
              { fields: { url: '/uk/music' } },
              { fields: { url: 'mailto:team@example.invalid' } },
            ],
          },
        },
      }).success,
    ).toBe(true);
  });
  it.each([
    { ticketUrl: 'javascript:alert(1)' },
    { url: 'https://person:password@example.invalid' },
    { fromPath: '//example.invalid' },
    { toPath: '/bad\\path' },
    { timezone: 'Not/A_Timezone' },
    { email: 'not-an-email' },
    { countryCode: 'ukr' },
    { tariffs: [{ seatsTotal: 2, seatsLeft: 3 }] },
    { schedule: { startDate: '2027-02-01T00:00:00Z', endDate: '2027-01-01T00:00:00Z' } },
    { episodes: [{ number: 1 }, { number: 1 }] },
  ])('rejects invalid nested content metadata', (data) => {
    expect(contentWriteSchema.safeParse(data).success).toBe(false);
  });
  it('requires private media for gated gallery photos, including partial updates', () => {
    expect(() =>
      check('galleryItems', { minLevel: 1, photo: { relationTo: 'media', value: 1 } }),
    ).toThrow();
    expect(() =>
      check(
        'galleryItems',
        { minLevel: 1 },
        { minLevel: 0, photo: { relationTo: 'media', value: 1 } },
      ),
    ).toThrow();
    expect(
      check('galleryItems', { minLevel: 1, photo: { relationTo: 'privateMedia', value: 2 } }),
    ).toMatchObject({ minLevel: 1 });
  });
  it('permits incomplete drafts and requires a video source before publishing', () => {
    expect(check('videos', { _status: 'draft', provider: 'youtube' })).toMatchObject({
      _status: 'draft',
    });
    expect(() => check('videos', { _status: 'published', provider: 'file' })).toThrow();
    expect(
      check('videos', { _status: 'published', provider: 'youtube', externalId: 'demo' }),
    ).toMatchObject({ externalId: 'demo' });
    expect(() => check('reels', { _status: 'published' })).toThrow();
  });
});
