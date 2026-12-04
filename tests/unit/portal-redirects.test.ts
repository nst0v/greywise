import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/go/[slug]/route';
import * as featureFlags from '@/config/features';
import {
  legacyBlogHost,
  legacyBlogLocale,
  legacyBlogRedirects,
  portalRedirects,
} from '@/config/redirects';
import { isRouteEnabled, resolveRoute } from '@/config/routes';
import { locales } from '@/i18n/config';

vi.mock('@/lib/payload', () => ({
  getPayloadClient: vi.fn(async () => ({
    find: vi.fn(async ({ where }: { where: { slug: { equals: string } } }) => {
      const links: Record<string, string> = { music: '/music', club: '/fans', courses: '/courses' };
      const targetPath = Object.hasOwn(links, where.slug.equals)
        ? links[where.slug.equals]
        : undefined;
      return { docs: targetPath ? [{ id: 1, targetPath }] : [] };
    }),
  })),
}));
afterEach(() => vi.restoreAllMocks());

describe('allowlisted short links', () => {
  it('redirects music to the same-origin Russian route', async () => {
    const response = await GET(new Request('https://portal.example.invalid/go/music'), {
      params: Promise.resolve({ slug: 'music' }),
    });
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://portal.example.invalid/ru/music');
  });

  it.each([
    'missing',
    'https://other.example.invalid',
    '//other.example.invalid',
    '../admin',
    '__proto__',
    'constructor',
    'music?next=https://other.example.invalid',
  ])('rejects unknown or injected slug %s', async (slug) => {
    const response = await GET(new Request('https://portal.example.invalid/go/unknown'), {
      params: Promise.resolve({ slug }),
    });
    expect(response.status).toBe(404);
    expect(response.headers.has('location')).toBe(false);
  });

  it('returns 404 when the destination section is disabled', async () => {
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature !== 'music');
    const response = await GET(new Request('https://portal.example.invalid/go/music'), {
      params: Promise.resolve({ slug: 'music' }),
    });
    expect(response.status).toBe(404);
    expect(response.headers.has('location')).toBe(false);
  });
});

describe('explicit legacy path mappings', () => {
  it('maps each locale privacy alias directly to its current legal page', () => {
    expect(portalRedirects).toEqual(
      locales.map((locale) => ({
        source: `/${locale}/privacy`,
        destination: `/${locale}/legal/privacy`,
        permanent: true,
      })),
    );
  });

  it('only declares observed blog paths with internal enabled destinations', () => {
    const hostPattern = new RegExp(`^${legacyBlogHost}$`, 'u');
    for (const host of ['greywiese.blog', 'www.greywiese.blog']) {
      expect(hostPattern.test(host)).toBe(true);
    }
    for (const host of [
      'evilgreywiese.blog',
      'greywieseXblog',
      'wwwXgreywiese.blog',
      'greywiese.blog.evil.invalid',
      'music.greywiese.blog',
    ]) {
      expect(hostPattern.test(host)).toBe(false);
    }
    expect(legacyBlogLocale).toBe('ru');
    expect(legacyBlogRedirects).toEqual([{ source: '/', destination: '/courses' }]);
    for (const { destination } of legacyBlogRedirects) {
      const id = resolveRoute(destination, legacyBlogLocale);
      expect(id).toBeDefined();
      if (id) expect(isRouteEnabled(id)).toBe(true);
    }
  });
});
