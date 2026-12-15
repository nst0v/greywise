import { expect, test } from '@playwright/test';

import releases from '../../src/modules/public-content/youtube-releases.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const channel = 'https://www.youtube.com/channel/UC1cyGje-DRza7ei9M_oYHNA/releases';

for (const locale of ['ru', 'uk'] as const) {
  const path = '/' + locale + '/music';

  test(`${locale} plays the selected release only after a click and returns focus on close`, async ({
    page,
  }) => {
    const external: string[] = [];
    page.on('request', (request) => {
      if (
        /(?:^|\.)(?:youtube(?:-nocookie)?|googlevideo|ytimg)\.com$/u.test(
          new URL(request.url()).hostname,
        )
      )
        external.push(request.url());
    });
    await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ body: '' }));
    await page.goto(path);
    await expect(page.locator('.music-toolbar a')).toHaveAttribute('href', channel);
    await expect(page.locator('main a[href*="/music/demo-album-"]')).toHaveCount(0);
    const cards = page.locator('.music-grid button');
    const titles = await cards.locator('.music-title').allTextContents();
    expect(titles).toEqual(expect.arrayContaining(releases.map(({ title }) => title)));
    await expect(page.locator('iframe')).toHaveCount(0);
    await expectAccessible(page);
    expect(external).toEqual([]);
    const card = cards.first();
    const title = await card.locator('.music-title').innerText();
    await card.locator('img').click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    const frame = dialog.locator('iframe');
    await expect(frame).toHaveAttribute('title', title);
    const link = new URL((await dialog.getByRole('link').getAttribute('href')) ?? '');
    expect(link.origin + link.pathname).toBe('https://www.youtube.com/watch');
    const video = link.searchParams.get('v');
    const playlist = link.searchParams.get('list');
    expect(video).toMatch(/^[\w-]{11}$/u);
    expect(playlist).toMatch(/^OLAK5uy_[\w-]{33}$/u);
    await expect(frame).toHaveAttribute(
      'src',
      `https://www.youtube-nocookie.com/embed/${video}?list=${playlist}&autoplay=1&rel=0&playsinline=1`,
    );
    await expect(frame).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(card).toBeFocused();
    await cards.nth(1).press('Enter');
    await expect(page.locator('iframe')).toHaveCount(1);
    await expect(page.locator('iframe')).not.toHaveAttribute('title', title);
    await page.locator('.music-player button').click();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => innerWidth),
    );
  });

  test(`${locale} retains the square release cover if the YouTube image fails`, async ({
    page,
  }) => {
    await page.route('**/_next/image?**', (route) => {
      const url = new URL(route.request().url()).searchParams.get('url');
      return url?.startsWith('https://i9.ytimg.com/') ? route.abort() : route.continue();
    });
    await page.goto(path + '?q=fashion%20queen');
    const card = page.locator('.music-grid button');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Fashion Queen');
    const id = releases.find(({ title }) => title === 'Fashion Queen')?.playlistId;
    const image = card.locator('img');
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) => {
          const current = new URL(img.currentSrc || location.href);
          return (
            img.naturalWidth > 0 &&
            img.naturalWidth === img.naturalHeight &&
            current.origin === location.origin &&
            current.searchParams.get('url')
          );
        }),
      )
      .toBe(`/music/${id}.webp`);
    await page.goto(path + '?q=missing-release-xyz');
    await expect(page.locator('.content-empty')).toBeVisible();
    await expect(page.locator('iframe,.music-release')).toHaveCount(0);
  });
}
