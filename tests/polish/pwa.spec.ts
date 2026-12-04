import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: installation metadata and public-only offline fallback`, async ({
    page,
    context,
  }, testInfo) => {
    test.skip(
      testInfo.project.use.viewport?.width !== 390 || testInfo.project.use.colorScheme === 'dark',
      'Offline behavior is independent of viewport and theme; run once per locale.',
    );
    const copy = locale === 'uk' ? uk : ru;
    await page.goto(`/${locale}`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveAttribute('href', `/manifest.webmanifest?locale=${locale}`);
    const manifestResponse = await page.request.get(`/manifest.webmanifest?locale=${locale}`);
    expect(manifestResponse.ok()).toBe(true);
    const manifest: unknown = await manifestResponse.json();
    expect(manifest).toMatchObject({
      lang: locale,
      start_url: `/${locale}`,
      display: 'standalone',
    });
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      '/icons/apple-touch-icon.png',
    );

    const cachedPaths = await page.evaluate(async () => {
      const cache = await caches.open('greywiese-offline-v1');
      return (await cache.keys()).map((request) => new URL(request.url).pathname).sort();
    });
    expect(cachedPaths).toEqual(['/offline/ru', '/offline/uk']);
    expect(
      cachedPaths.some((pathname) => /account|admin|api|checkout|orders/u.test(pathname)),
    ).toBe(false);

    try {
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { name: copy.offline.title })).toBeVisible();
      await expect(page.getByRole('link', { name: copy.offline.retry })).toHaveAttribute(
        'href',
        `/${locale}`,
      );
      expect(
        await page.locator('body').evaluate((element) => element.scrollWidth <= window.innerWidth),
      ).toBe(true);
    } finally {
      await context.setOffline(false);
    }
  });
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: browser chrome follows the current surface theme`, async ({ page }) => {
    await page.goto(`/${locale}/music`);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await page.waitForFunction(() => {
        const expected = getComputedStyle(document.documentElement)
          .getPropertyValue('--color-background')
          .trim();
        const tags = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
        return tags.length > 0 && tags.every((tag) => tag.content === expected);
      });
    }
  });
}
