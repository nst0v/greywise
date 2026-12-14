import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };

const channelUrl = 'https://www.youtube.com/channel/UC1cyGje-DRza7ei9M_oYHNA';

for (const locale of ['ru', 'uk'] as const) {
  const copy = locale === 'ru' ? ru : uk;
  const path = '/' + locale + '/watch';
  test(`${locale} the video list leads to a click-to-load channel player`, async ({ page }) => {
    const thirdParty: string[] = [];
    page.on('request', (request) => {
      if (
        /(?:^|\.)(?:youtube(?:-nocookie)?|googlevideo|ytimg)\.com$/u.test(
          new URL(request.url()).hostname,
        )
      )
        thirdParty.push(request.url());
    });
    await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ body: '' }));
    await page.goto(path);
    await expect(page.getByRole('link', { name: copy.channelArchive })).toHaveAttribute(
      'href',
      channelUrl,
    );
    const cards = page.locator('.content-grid__item');
    await expect(page.locator('main a[href*="/watch/demo-"]')).toHaveCount(0);
    const links = await cards
      .locator('h2 a')
      .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    if (!links.length) {
      await expect(page.locator('.content-empty')).toHaveText(copy.videoUnavailable);
      expect(thirdParty).toEqual([]);
      return;
    }
    expect(new Set(links).size).toBe(links.length);
    expect(links.length).toBeLessThanOrEqual(15);
    const first = cards.first();
    const href = await first.locator('h2 a').getAttribute('href');
    if (!href) throw new Error('Missing video URL');
    const title = await first.locator('h2').innerText();
    await first.getByRole('link', { name: copy.watchVideo, exact: true }).click();
    await expect(page).toHaveURL(href);
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(page.locator('iframe, .content-video video')).toHaveCount(0);
    expect(thirdParty).toEqual([]);
    const link = page.getByRole('link', { name: copy.openYouTube, exact: true });
    await expect(link).toHaveAttribute(
      'href',
      /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/u,
    );
    const id = new URL((await link.getAttribute('href')) ?? '').searchParams.get('v');
    if (href.startsWith(path + '/yt_')) expect(href).toBe(path + '/yt_' + id);
    await page.getByRole('button', { name: copy.loadVideo, exact: true }).click();
    await expect(page.locator('iframe')).toHaveAttribute(
      'src',
      `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&start=0`,
    );
  });

  test(`${locale} a guessed video ID or a demo slug cannot select a player`, async ({
    request,
  }) => {
    for (const slug of ['yt_dQw4w9WgXcQ', 'demo-vlog-1']) {
      const response = await request.get(path + '/' + slug);
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toContain('youtube-nocookie.com/embed/');
    }
  });
}
