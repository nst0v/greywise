import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/content/service', () => ({ listPublicPages: vi.fn(async () => []) }));
vi.mock('@/modules/public-content/service', () => ({ listContentPaths: vi.fn(async () => []) }));
vi.mock('@/modules/settings/runtime', async () => {
  const { resolveSitePolicy } = await import('@/modules/settings/policy');
  return { getSitePolicy: vi.fn(async () => resolveSitePolicy({})) };
});

import sitemap from '@/app/sitemap';
import * as featureFlags from '@/config/features';
import { publicRoutePaths, routePath } from '@/config/routes';
import { locales } from '@/i18n/config';
import { listPublicPages } from '@/modules/content/service';
import { localizedUrl } from '@/modules/seo/metadata';
import { resolveSitePolicy } from '@/modules/settings/policy';
import { getSitePolicy } from '@/modules/settings/runtime';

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
    expect(track).toBeUndefined();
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

  it('indexes the independent poll archive when the CMS hides questions', async () => {
    vi.mocked(getSitePolicy).mockResolvedValueOnce(
      resolveSitePolicy({ featureOverrides: [{ feature: 'questions', enabled: false }] }),
    );
    const paths = (await sitemap({ id: 'uk' })).map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain('/uk/polls');
    expect(paths).not.toContain('/uk/questions');
  });

  it('returns no entries and does not fetch CMS data for an unsupported locale', async () => {
    vi.mocked(listPublicPages).mockClear();
    expect(await sitemap({ id: 'en' })).toEqual([]);
    expect(listPublicPages).not.toHaveBeenCalled();
  });
});
