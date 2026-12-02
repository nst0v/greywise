import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/content/service', () => ({ listPublicPages: vi.fn(async () => []) }));

import sitemap from '@/app/sitemap';
import * as featureFlags from '@/config/features';
import { publicRoutePaths, routePath } from '@/config/routes';
import { locales } from '@/i18n/config';
import { listPublicPages } from '@/modules/content/service';
import { localizedUrl } from '@/modules/seo/metadata';

afterEach(() => vi.restoreAllMocks());

describe('skeleton sitemap integration', () => {
  it.each(locales)('includes every enabled %s shell with sibling locale URLs', async (locale) => {
    const entries = await sitemap({ id: locale });
    expect(entries.map((entry) => entry.url)).toEqual(
      publicRoutePaths(locale).map((pathname) => localizedUrl(locale, pathname)),
    );
    const track = entries.find(
      (entry) => entry.url === localizedUrl(locale, routePath('track', locale)),
    );
    expect(track?.alternates?.languages).toEqual({
      ru: localizedUrl('ru', routePath('track', 'ru')),
      uk: localizedUrl('uk', routePath('track', 'uk')),
      'x-default': localizedUrl('ru', routePath('track', 'ru')),
    });
  });

  it('omits a disabled section and all its descendants in both locale maps', async () => {
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature !== 'fans');
    for (const locale of locales) {
      const entries = await sitemap({ id: locale });
      const paths = entries.map((entry) => new URL(entry.url).pathname);
      expect(paths.some((path) => path.startsWith(`/${locale}/fans`))).toBe(false);
      expect(paths).toContain(`/${locale}/music`);
    }
  });

  it('returns no entries and does not fetch CMS data for an unsupported locale', async () => {
    vi.mocked(listPublicPages).mockClear();
    expect(await sitemap({ id: 'en' })).toEqual([]);
    expect(listPublicPages).not.toHaveBeenCalled();
  });
});
