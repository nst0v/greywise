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
    const cards = page.locator('.watch-grid article');
    await expect(page.locator('main a[href*="/watch/demo-"]')).toHaveCount(0);
    const links = await cards
      .locator('a')
      .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    if (!links.length) {
      await expect(page.locator('.content-empty')).toHaveText(copy.videoUnavailable);
      expect(thirdParty).toEqual([]);
      return;
    }
    expect(new Set(links).size).toBe(links.length);
    expect(links.length).toBeLessThanOrEqual(15);
    const first = cards.first();
    const gap = await first.locator('.watch-thumbnail').evaluate((thumbnail) => {
      const bounds = thumbnail.getBoundingClientRect();
      const play = thumbnail.querySelector('.watch-play')?.getBoundingClientRect();
      if (!play) throw new Error('Missing play icon');
      // The inner edges of the frame sit 4% across and 5% down the original artwork.
      return {
        left: play.left - bounds.left - bounds.width * 0.04,
        top: play.top - bounds.top - bounds.height * 0.05,
      };
    });
    expect(gap.left).toBeGreaterThanOrEqual(3);
    expect(gap.top).toBeGreaterThanOrEqual(3);
    const href = await first.locator('a').getAttribute('href');
    if (!href) throw new Error('Missing video URL');
    const title = await first.locator('h2').innerText();
    await first.getByRole('link').click();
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

  test(`${locale} filters channel formats, opens the player first and continues without repeats`, async ({
    page,
  }) => {
    await page.goto(path + '?type=unknown');
    const tabs = page.locator('.watch-toolbar nav');
    const current = tabs.locator('[aria-current="page"]');
    await expect(current).toHaveText(copy.all);
    const cards = page.locator('.watch-grid .watch-card');
    const originals = await cards.evaluateAll((items) =>
      items.map((item) => ({
        href: item.getAttribute('href'),
        short: !!item.querySelector('.watch-info span'),
      })),
    );
    for (const [label, short] of [
      [copy.episodes, false],
      [copy.shorts, true],
    ] as const) {
      await tabs.getByRole('link', { name: label, exact: true }).click();
      await expect(current).toHaveText(label);
      const subset = originals.filter((video) => video.short === short);
      await expect(cards).toHaveCount(subset.length);
      expect(
        await cards.evaluateAll((items) => items.map((item) => item.getAttribute('href'))),
      ).toEqual(subset.map((video) => video.href));
      const clip = subset.find((video) => video.href?.startsWith(path + '/yt_'));
      if (!clip?.href) continue;
      await page.locator(`.watch-grid a[href="${clip.href}"]`).click();
      const frame = page.locator('.content-video');
      await expect(frame).toBeVisible();
      const layout = await page.locator('main').evaluate((main) => {
        const video = main.querySelector('.content-video')?.getBoundingClientRect();
        const title = main.querySelector('h1');
        if (!video || !title) throw new Error('Missing video heading or player');
        return {
          offset: video.top - main.getBoundingClientRect().top,
          ratio: video.width / video.height,
          distance: title.getBoundingClientRect().top - video.bottom,
          size: parseFloat(getComputedStyle(title).fontSize),
          overflow: document.documentElement.scrollWidth - innerWidth,
          covered: [...main.querySelectorAll('.watch-actions a')].some((link) => {
            const chat = document.querySelector('[data-chat]')?.getBoundingClientRect();
            const rect = link.getBoundingClientRect();
            return (
              chat && rect.right > chat.left && rect.top < chat.bottom && rect.bottom > chat.top
            );
          }),
        };
      });
      expect(layout.offset).toBeLessThanOrEqual(24);
      expect(layout.ratio).toBeCloseTo(short ? 9 / 16 : 16 / 9, 2);
      expect(layout.distance).toBeGreaterThanOrEqual(0);
      expect(layout.distance).toBeLessThanOrEqual(20);
      expect(layout.size).toBeLessThanOrEqual(32);
      expect(layout.covered).toBe(false);
      expect(layout.overflow).toBeLessThanOrEqual(0);
      await expect(page.locator('.content-video__poster img')).toHaveAttribute(
        'src',
        /maxresdefault\.jpg/u,
      );
      await expect(page.locator('.watch-next a[href="' + clip.href + '"]')).toHaveCount(0);
      await expect(page.locator('.content-video__privacy')).toHaveCount(0);
      const next = page.locator('.watch-next .watch-card').first();
      const nextHref = (await next.count()) ? await next.getAttribute('href') : undefined;
      if (nextHref) {
        expect(originals.map((video) => video.href)).toContain(nextHref);
        await next.click();
        await expect(page).toHaveURL(nextHref);
        await expect(page.locator('.content-video__poster')).toBeInViewport();
      }
      await page.getByRole('link', { name: copy.allVideos, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(current).toHaveText(copy.all);
    }
  });

  test(`${locale} a missing HD image falls back locally without moving the player`, async ({
    page,
  }) => {
    await page.goto(path);
    const video = page.locator('.watch-grid a[href*="/watch/yt_"]').first();
    if (!(await video.count())) {
      await expect(page.locator('.content-empty')).toBeVisible();
      return;
    }
    const href = await video.getAttribute('href');
    if (!href) throw new Error('Missing feed URL');
    await page.route('**/_next/image?**', (route) =>
      route.request().url().includes('maxresdefault.jpg') ? route.abort() : route.continue(),
    );
    await page.goto(href);
    const poster = page.locator('.content-video__poster');
    const image = poster.locator('img');
    await expect(image).toHaveAttribute('src', /hqdefault\.jpg/u);
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) => {
          const current = new URL(img.currentSrc || location.href);
          return (
            current.origin === location.origin &&
            current.pathname === '/_next/image' &&
            current.searchParams.get('url')?.endsWith('/hqdefault.jpg') &&
            img.naturalWidth > 0
          );
        }),
      )
      .toBe(true);
    await expect(poster).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
    await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ body: '' }));
    await poster.focus();
    const box = await poster.boundingBox();
    await page.keyboard.press('Enter');
    const player = page.locator('.content-video iframe');
    await expect(player).toBeVisible();
    expect(await player.boundingBox()).toEqual(box);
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
