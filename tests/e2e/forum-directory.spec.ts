import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/forum.json' with { type: 'json' };
import uk from '../../messages/uk/forum.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

test.use({ serviceWorkers: 'block' });

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} forum opens a discussion from its whole row and retains section filters`, async ({
    page,
    isMobile,
  }) => {
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.goto('/' + locale + '/community');
    const main = page.getByRole('main');
    const menu = main.getByRole('navigation', { name: copy.categories });
    const toggle = menu.locator('button[aria-expanded]');
    const category = menu.locator('a[href*="/community/news"]');
    const query = main.getByRole('searchbox', { name: copy.search });
    const filter = main.getByRole('combobox', { name: copy.filter });
    const language = main.getByRole('combobox', { name: copy.language });
    await expect(filter).toBeVisible();
    await expect(filter.locator('option[value="mine"],option[value="followed"]')).toHaveCount(0);
    const topic = main.locator('a[href*="/community/t/"]').first();
    const empty = main.getByText(copy.empty, { exact: true });
    await expect(topic.or(empty)).toBeVisible();
    test.skip(await empty.isVisible(), 'Requires public topics');
    await expect(topic).toBeInViewport();
    await expect(main.getByRole('link', { name: copy.signInToStart })).toHaveAttribute(
      'href',
      /returnTo=/u,
    );
    const href = await topic.getAttribute('href');
    if (!href) throw new Error('Missing discussion link');
    const destination = new URL(href, page.url());
    const heading = await topic.innerText();
    const row = main
      .getByRole('listitem')
      .filter({ has: page.locator('a[href*="/community/t/"]') })
      .first();
    await page.evaluate(() => document.fonts.ready);
    const rect = await row.boundingBox();
    const sections = await menu.boundingBox();
    const navigation = await menu.elementHandle();
    if (!rect || !sections) throw new Error('Missing forum columns');
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      (url) => url.pathname === destination.pathname,
      async (route) => {
        if (route.request().headers().rsc === '1') await gate;
        await route.continue();
      },
    );
    try {
      await row.click({ position: { x: rect.width - 18, y: rect.height / 2 } });
      await expect(page.locator('.route-update')).toBeVisible();
      await expect(isMobile ? toggle : category).toBeVisible();
      await expect(query).toBeVisible();
    } finally {
      release?.();
    }
    await expect(page).toHaveURL(destination.href);
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(heading);
    expect(await navigation.evaluate((element) => element.isConnected)).toBe(true);
    await expect(query).toBeVisible();
    await expect(filter).toHaveCount(0);
    const firstPost = main.getByRole('article').first();
    await expect(firstPost).toBeVisible();
    if (isMobile) {
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.click();
      await expect(category).toBeVisible();
      await toggle.press('Escape');
      await expect(category).toBeHidden();
      await expect(toggle).toBeFocused();
    } else {
      await expect(category).toBeVisible();
      expect(await menu.boundingBox()).toMatchObject({
        x: sections.x,
        y: sections.y,
        width: sections.width,
      });
      expect(sections.x + sections.width).toBeLessThan(rect.x);
      expect(await firstPost.boundingBox()).toMatchObject({
        x: rect.x,
        y: rect.y,
        width: rect.width,
      });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await main.getByRole('link', { name: copy.title, exact: true }).click();
    await filter.selectOption('hot');
    await language.selectOption('ru');
    if (await toggle.isVisible()) await toggle.click();
    await expect(category).toHaveAttribute('href', /\/news\?filter=hot&language=ru$/u);
    await category.click();
    await expect(page).toHaveURL(/\/community\/news\?filter=hot&language=ru$/u);
    await expect(filter).toHaveValue('hot');
    await expect(language).toHaveValue('ru');
    await expect(category).toHaveAttribute('aria-current', 'page');
    await expect(topic).toBeVisible();
    await expect(page).toHaveTitle(/\S/u);
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    await expectAccessible(page);
    const directory = page.url();
    await topic.press('Enter');
    await expect(firstPost).toBeVisible();
    const back = main.getByRole('link', { name: copy.back, exact: true });
    await expect(back).toHaveAttribute('href', /\/community\/news\?filter=hot&language=ru$/u);
    if (isMobile) await toggle.click();
    await expect(category).toHaveAttribute('aria-current', 'location');
    await expect(category).toHaveAttribute('href', /\/news\?filter=hot&language=ru$/u);
    await category.click();
    await expect(page).toHaveURL(directory);
    await expect(filter).toHaveValue('hot');
    await expect(language).toHaveValue('ru');
    await query.fill('кадр');
    await query.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=/u);
    await expect(main.getByRole('searchbox')).toHaveValue('кадр');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('reading further down the forum keeps the menu pinned and restores the selected row', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Pinned sections are desktop only');
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
  await page.goto('/ru/community');
  const main = page.getByRole('main');
  const topics = main.locator('a[href*="/community/t/"]');
  await expect(topics.first().or(main.getByText(ru.empty, { exact: true }))).toBeVisible();
  test.skip((await topics.count()) < 8, 'Requires a scrollable list of public topics');
  const menu = main.getByRole('navigation', { name: ru.categories });
  const topic = topics.nth(7);
  await page.evaluate(() => document.fonts.ready);
  await topic.evaluate((link) => link.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const scroll = await page.evaluate(() => window.scrollY);
  const position = await menu.boundingBox();
  if (!position) throw new Error('Missing forum sections');
  const heading = await topic.innerText();
  await topic.click();
  const title = main.getByRole('heading', { level: 1 });
  await expect(title).toHaveText(heading);
  await expect(title).toBeInViewport();
  // The browser rounds scroll positions to a device pixel.
  expect((await menu.boundingBox())?.y).toBeCloseTo(position.y, 0);
  await expectAccessible(page);
  await page.goBack();
  await expect(topic).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
});
