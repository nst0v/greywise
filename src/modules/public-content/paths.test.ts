import { afterEach, describe, expect, it, vi } from 'vitest';

import * as flags from '@/config/features';

import { contentPath, resolveContentRoute } from './paths';

import type { ContentCollection } from './types';

afterEach(() => vi.restoreAllMocks());

describe('public content URL boundaries', () => {
  it.each<[{ collection: ContentCollection; root: string }]>([
    [{ collection: 'albums', root: 'music' }],
    [{ collection: 'videos', root: 'watch' }],
    [{ collection: 'galleryAlbums', root: 'fans/gallery' }],
    [{ collection: 'galleryItems', root: 'fans/gallery' }],
    [{ collection: 'events', root: 'events' }],
    [{ collection: 'news', root: 'news' }],
    [{ collection: 'posts', root: 'journal' }],
    [{ collection: 'courses', root: 'courses' }],
  ])('encodes an editorial slug as one path segment: $collection', ({ collection, root }) => {
    expect(contentPath(collection, 'пісня /?#')).toBe(
      `/${root}/${encodeURIComponent('пісня /?#')}`,
    );
    expect(
      new URL(contentPath(collection, '//outside.invalid'), 'https://portal.invalid').origin,
    ).toBe('https://portal.invalid');
  });
  it('encodes both album and track segments independently', () => {
    expect(contentPath('tracks', 'track/../../x', 'album?draft')).toBe(
      '/music/album%3Fdraft/track%2F..%2F..%2Fx',
    );
  });
  it.each([
    [[], null],
    [['music'], { collection: 'albums' }],
    [['music', 'album'], { collection: 'albums', slug: 'album' }],
    [['music', 'album', 'track'], { collection: 'tracks', album: 'album', slug: 'track' }],
    [['watch'], { collection: 'videos' }],
    [['watch', 'clip'], { collection: 'videos', slug: 'clip' }],
    [['events'], { collection: 'events' }],
    [['events', 'evening'], { collection: 'events', slug: 'evening' }],
    [['news'], { collection: 'news' }],
    [['news', 'letter'], { collection: 'news', slug: 'letter' }],
    [['journal'], { collection: 'posts' }],
    [['journal', 'letter'], { collection: 'posts', slug: 'letter' }],
    [['journal', 'category', 'diary'], { collection: 'posts', query: { category: 'diary' } }],
    [['journal', 'tag', 'voice'], { collection: 'posts', query: { tag: 'voice' } }],
    [['courses'], { collection: 'courses' }],
    [['courses', 'voice'], { collection: 'courses', slug: 'voice' }],
    [['learn', 'voice', '2'], { collection: 'courses', slug: 'voice', episode: 2 }],
    [['fans', 'gallery'], { collection: 'galleryAlbums' }],
    [['fans', 'gallery', 'paper'], { collection: 'galleryAlbums', slug: 'paper' }],
  ] as const)('resolves only the intended collection for %j', (parts, expected) => {
    expect(resolveContentRoute(parts)).toEqual(expected);
  });
  it.each([
    ['music', '', 'track'],
    ['music', 'album', ''],
    ['music', 'album', 'track', 'extra'],
    ['watch', 'clip', 'extra'],
    ['events', 'evening', 'extra'],
    ['news', 'letter', 'extra'],
    ['journal', 'unknown', 'letter'],
    ['journal', 'tag', ''],
    ['journal', 'category', 'diary', 'extra'],
    ['courses', 'voice', 'extra'],
    ['learn', '', '1'],
    ['learn', 'voice', '-1'],
    ['learn', 'voice', '1.5'],
    ['learn', 'voice', '1e3'],
    ['learn', 'voice', 'episode'],
    ['learn', 'voice', '1', 'extra'],
    ['fans', 'other'],
    ['fans', 'gallery', 'paper', 'extra'],
    ['privateMedia', 'secret'],
    ['admin', 'users'],
    ['unknown', 'slug'],
  ])('rejects invalid or overlong path segments: %j', (...parts) => {
    expect(resolveContentRoute(parts)).toBeNull();
  });
  it.each([
    ['music', ['music']],
    ['music', ['music', 'album', 'track']],
    ['watch', ['watch', 'clip']],
    ['events', ['events', 'evening']],
    ['blog', ['journal', 'letter']],
    ['blog', ['news', 'letter']],
    ['courses', ['courses', 'voice']],
    ['courses', ['learn', 'voice', '1']],
    ['fans', ['fans', 'gallery', 'paper']],
    ['fanUploads', ['fans', 'gallery']],
  ] as const)('keeps disabled %s content unreachable', (feature, parts) => {
    const original = flags.isEnabled;
    vi.spyOn(flags, 'isEnabled').mockImplementation(
      (candidate) => candidate !== feature && original(candidate),
    );
    expect(resolveContentRoute(parts)).toBeNull();
  });
});
