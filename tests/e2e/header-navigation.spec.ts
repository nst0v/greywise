import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };

test('a disclosure opened before hydration closes with Escape after scripts load', async ({
  page,
}, info) => {
  const mobile = info.project.name.startsWith('mobile');
  const toggle = page.locator(mobile ? '.header-actions summary' : '.more-navigation summary');
  await page.emulateMedia({ colorScheme: 'dark' });
  let releaseScripts: (() => void) | undefined;
  const scripts = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (route.request().resourceType() === 'script') await scripts;
    await route.continue();
  });
  try {
    await page.goto('/ru/watch', { waitUntil: 'commit' });
    await toggle.click();
    await expect(page.locator('.site-header details[open]')).toHaveCount(1);
  } finally {
    releaseScripts?.();
  }
  await expect(page.getByRole('button', { name: ru.site.switchToLight })).toBeVisible();
  if (mobile) await expect(page.getByRole('banner').getByRole('searchbox')).toBeVisible();
  await toggle.press('Escape');
  await expect(page.locator('.site-header details[open]')).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

for (const locale of ['ru', 'uk']) {
  test(
    'active navigation follows clicks and browser history without a reload / ' + locale,
    async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const base = '/' + locale;
      const nav = page.locator(mobile ? '.mobile-tabs' : '.desktop-navigation');
      const brand = page.locator('.site-header .wordmark');
      await page.goto(base + '?from=instagram');
      const started = await page.evaluate(() => performance.timeOrigin);
      const check = async (path: string) => {
        const current = nav.locator(':scope > a[aria-current]');
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute('aria-current', 'page');
        await expect(current).toHaveAttribute('href', base + path);
        await expect(current).toHaveCSS('font-weight', '600');
        await expect(current).toHaveCSS('content', '""', { pseudo: 'after' });
        await expect(current).toHaveCSS('height', /^[1-9][\d.]*px$/u, { pseudo: 'after' });
        if (path === '') await expect(brand).toHaveAttribute('aria-current', 'page');
        else await expect(brand).not.toHaveAttribute('aria-current');
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
      };
      await check('');
      const lastPath = mobile ? '/fans' : '/shop';
      const paths = ['/community', '/questions', lastPath];
      if (!mobile) {
        await expect(nav.locator(`a[href="${base}/fans"] + .more-navigation`)).toBeVisible();
        await expect(nav.locator(`.more-navigation a[href="${base}/fans"]`)).toHaveCount(0);
        paths.unshift('/fans');
      }
      for (const path of paths) {
        await nav.locator(`:scope > a[href="${base}${path}"]`).click();
        await expect(page).toHaveURL(base + path);
        if (!mobile) await page.mouse.move(10, 350);
        await check(path);
      }
      await page.goBack();
      await expect(page).toHaveURL(base + '/questions');
      await check('/questions');
      await page.goForward();
      await expect(page).toHaveURL(base + lastPath);
      await check(lastPath);
      await brand.click();
      await expect(page).toHaveURL(base);
      await check('');
    },
  );

  test(`${locale} mobile menu keeps the bottom tabs usable while scrolling`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile navigation only');
    await page.setViewportSize({ width: 390, height: 480 });
    await page.goto(`/${locale}/questions`);
    const copy = locale === 'ru' ? ru : uk;
    const link = page.locator('.mobile-tabs').getByRole('link', {
      name: copy.navigation.questions,
      exact: true,
    });
    await expect(link.getByText(copy.navigation.questions, { exact: true })).toBeVisible();
    await expect(link).toHaveAttribute('href', `/${locale}/questions`);
    await page.evaluate(() => document.fonts.ready);
    const tabs = page.locator('.mobile-tabs');
    const toggle = tabs.getByRole('button');
    const sheet = page.locator('#mobile-menu-sheet');
    const position = await toggle.boundingBox();
    await toggle.tap();
    await expect(sheet).toBeVisible();
    await expect(
      sheet.locator(
        '.mobile-menu__links a[href$="/questions"], .mobile-menu__links a[href$="/polls"]',
      ),
    ).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(tabs.getByRole('link')).toHaveCount(4);
    const last = sheet.locator('.mobile-menu__links a').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    const bottom = await last.evaluate((node) => node.getBoundingClientRect().bottom);
    expect(bottom).toBeLessThanOrEqual(
      await tabs.evaluate((node) => node.getBoundingClientRect().top),
    );
    expect(await toggle.boundingBox()).toEqual(position);
    await toggle.tap();
    await expect(sheet).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page).toHaveURL(`/${locale}/questions`);

    await toggle.tap();
    await expect(sheet).toBeVisible();
    await tabs.locator(`a[href="/${locale}/fans"]`).tap();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(`/${locale}/fans`);
  });

  test(`${locale} forum categories keep the forum highlighted as the parent section`, async ({
    page,
  }, info) => {
    const nav = page.locator(
      info.project.name.startsWith('mobile') ? '.mobile-tabs' : '.desktop-navigation',
    );
    await page.goto(`/${locale}/community/news?filter=hot`);
    const current = nav.locator(':scope > a[aria-current]');
    await expect(current).toHaveAttribute('href', `/${locale}/community`);
    await expect(current).toHaveAttribute('aria-current', 'location');
    await expect(current).toHaveCSS('content', '""', { pseudo: 'after' });
    await current.click();
    await expect(page).toHaveURL(`/${locale}/community`);
    await expect(current).toHaveAttribute('aria-current', 'page');
  });

  test(`${locale} primary navigation fits the screen and keeps each tap target clear`, async ({
    page,
  }, info) => {
    const mobile = info.project.name.startsWith('mobile');
    const controls = page.locator(
      mobile
        ? '.mobile-tabs > :is(a, button)'
        : '.desktop-navigation > a, .more-navigation summary',
    );
    await page.goto(`/${locale}/questions`);
    for (const width of mobile ? [320, 375, 384, 390, 768] : [1024, 1200, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(controls).toHaveCount(mobile ? 5 : 6);
      await page.evaluate(() => document.fonts.ready);
      const bounds = await controls.evaluateAll((elements) =>
        elements.map((element) => {
          const { left, right, top, width, height } = element.getBoundingClientRect();
          return {
            left,
            right,
            width,
            height,
            overflow: element.scrollWidth - element.clientWidth,
            reachable: element.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            ),
          };
        }),
      );
      let end = 0;
      for (const box of bounds) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.left).toBeGreaterThanOrEqual(end);
        expect(box.right).toBeLessThanOrEqual(width);
        expect(box.overflow).toBeLessThanOrEqual(1);
        expect(box.reachable).toBe(true);
        end = box.right;
      }
      if (mobile) {
        const tabs = page.locator('.mobile-tabs');
        await expect(tabs).toBeInViewport({ ratio: 1 });
        const chat = page.locator('[data-chat]');
        if (await chat.isVisible()) {
          const panelBottom = await chat.evaluate((node) => node.getBoundingClientRect().bottom);
          const tabsTop = await tabs.evaluate((node) => node.getBoundingClientRect().top);
          expect(panelBottom).toBeLessThanOrEqual(tabsTop);
        }
      }
    }
  });
}
