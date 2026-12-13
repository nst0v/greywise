import { expect, test } from '@playwright/test';

import { navigationGroups, routePath } from '@/config/routes';
import { locales } from '@/i18n/config';
import { ownLanguageLabels } from '@/i18n/messages';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

import type { Locator } from '@playwright/test';

const messages = { ru, uk };

for (const locale of locales) {
  const copy = messages[locale];

  test(`${locale} navigation exposes the desktop links or the five mobile tabs`, async ({
    page,
  }, testInfo) => {
    await page.goto(`/${locale}`);
    const mobile = testInfo.project.name.startsWith('mobile');
    const banner = page.getByRole('banner');
    const search = banner.locator('summary').filter({ hasText: copy.navigation.search });
    await search.focus();
    await page.keyboard.press('Enter');
    const searchbox = banner.getByRole('searchbox');
    await expect(searchbox).toBeInViewport({ ratio: 1 });
    await expect(banner.locator('form')).toHaveAttribute('action', `/${locale}/search`);
    await page.keyboard.press('Tab');
    await expect(searchbox).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(searchbox).not.toBeVisible();
    await expect(search).toBeFocused();
    await expect(
      banner.getByRole('link', { name: copy.navigation.login, exact: true }),
    ).toHaveAttribute('href', `/${locale}/account`);

    const checkMenu = async (menu: Locator) => {
      const primary = mobile ? navigationGroups.mobile : navigationGroups.desktop;
      for (const id of primary) {
        const path = routePath(id, locale);
        await expect(menu.locator(`a[href="/${locale}${path === '/' ? '' : path}"]`)).toHaveCount(
          0,
        );
      }
      for (const id of mobile ? navigationGroups.sheet : navigationGroups.more) {
        const hint =
          id === 'fans' ? copy.navigation.fansHint : id === 'vip' ? copy.navigation.vipHint : '';
        const name = hint ? copy.navigation[id] + ' ' + hint : copy.navigation[id];
        const link = menu.getByRole('link', { name, exact: true });
        await expect(link).toHaveAttribute('href', `/${locale}${routePath(id, locale)}`);
        if (hint) await expect(link.getByText(hint)).toBeVisible();
      }
      await expectAccessible(page);
    };

    if (mobile) {
      const tabs = page.getByRole('navigation', { name: copy.navigation.mobile, exact: true });
      await expect(tabs.getByRole('link')).toHaveCount(4);
      for (const id of navigationGroups.mobile) {
        await expect(
          tabs.getByRole('link', { name: copy.navigation[id], exact: true }),
        ).toHaveAttribute(
          'href',
          `/${locale}${routePath(id, locale) === '/' ? '' : routePath(id, locale)}`,
        );
      }
      const menu = tabs.getByRole('button', { name: copy.site.menu, exact: true });
      await menu.focus();
      await page.keyboard.press('Enter');
      const sheet = page.getByRole('dialog', { name: copy.site.navigation, exact: true });
      await expect(sheet).toBeVisible();
      await checkMenu(sheet.locator('.mobile-menu__links'));
      await expect(
        sheet.getByRole('link', { name: ownLanguageLabels.uk.label, exact: true }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet).not.toBeVisible();
      await expect(menu).toBeFocused();
    } else {
      const navigation = banner.getByRole('navigation', {
        name: copy.site.navigation,
        exact: true,
      });
      for (const id of navigationGroups.desktop) {
        await expect(
          navigation.getByRole('link', { name: copy.navigation[id], exact: true }),
        ).toBeVisible();
      }
      const more = navigation.locator('summary');
      await more.focus();
      await page.keyboard.press('Enter');
      await checkMenu(navigation.locator('details'));
      await page.keyboard.press('Tab');
      await expect(navigation.locator('details a').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(more).toBeFocused();
      await expect(navigation.locator('details[open]')).toHaveCount(0);
    }
    const footer = page.getByRole('contentinfo');
    for (const id of navigationGroups.footer) {
      const href = `/${locale}${routePath(id, locale)}`;
      const link = footer.getByRole('link', { name: copy.navigation[id], exact: true });
      // Only published policies may appear in the public navigation.
      if (id === 'rules' || href.includes('/legal/')) {
        const response = await page.request.get(href);
        if (response.status() === 404) {
          await expect(link).toHaveCount(0);
          continue;
        }
        expect(response.status()).toBe(200);
      }
      await expect(link).toHaveAttribute('href', href);
    }
    await expectAccessible(page);
  });
}

test('only a saved track exposes the player, with keyboard access across routes', async ({
  page,
}, testInfo) => {
  await page.goto('/ru');
  const trigger = page.getByRole('button', { name: ru.player.open, exact: true });
  await expect(trigger).toHaveCount(0);
  await page.route('**/api/media/audio/1', (route) => route.abort());
  await page.evaluate(() => {
    localStorage.setItem(
      'greywiese-player',
      JSON.stringify({
        version: 0,
        state: {
          queue: [{ id: 1, title: 'Проверка очереди', duration: 10 }],
          index: 0,
          volume: 0.8,
          positions: {},
          shuffle: false,
          repeat: 'off',
        },
      }),
    );
  });
  await page.reload();
  await trigger.press('Enter');
  const player = page.locator('[data-mini-player]');
  await expect(player).toBeVisible();
  await expect(player.getByRole('slider', { name: ru.player.seek })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(player).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  const navigation = testInfo.project.name.startsWith('mobile')
    ? page.getByRole('navigation', { name: ru.navigation.mobile, exact: true })
    : page.getByRole('banner').getByRole('navigation', { name: ru.site.navigation, exact: true });
  await navigation.getByRole('link', { name: ru.navigation.community, exact: true }).click();
  await expect(page).toHaveURL('/ru/community');
  await expect(player).toBeVisible();
  await player.getByRole('button', { name: ru.player.close, exact: true }).click();
  await expect(player).not.toBeVisible();
});

test('a published track switches to its localized sibling and back', async ({ page }) => {
  // Album and track slugs are owned by the CMS. The original skeleton uses fictional paths.
  await page.goto('/ru/music');
  const album = await page.locator('main a[href^="/ru/music/"]').first().getAttribute('href');
  if (!album) throw new Error('Expected a published album');
  await page.goto(album);
  const track = await page.locator(`main a[href^="${album}/"]`).first().getAttribute('href');
  if (!track) throw new Error('Expected a published track');
  const suffix = '?from=instagram#main-content';
  await page.goto(track + suffix);
  const heading = page.getByRole('main').getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  const original = await heading.textContent();
  if (!original) throw new Error('Missing track title');
  const alternate = page.locator('link[rel="alternate"][hreflang="uk"]');
  const target = await alternate.getAttribute('href');
  if (!target) throw new Error('Expected the Ukrainian edition');
  const translation = new URL(target).pathname;
  expect(translation).toMatch(/^\/uk\/music\/[^/]+\/[^/]+$/u);
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: ownLanguageLabels.uk.label, exact: true }).click();
  await expect(page).toHaveURL(translation + suffix);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(heading).toBeVisible();
  await expect(heading).not.toHaveText(original);
  await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute(
    'href',
    new URL(track, page.url()).href,
  );
  await footer.getByRole('link', { name: ownLanguageLabels.ru.label, exact: true }).click();
  await expect(page).toHaveURL(track + suffix);
  await expect(heading).toHaveText(original);
});

test('legacy privacy redirects directly to the new legal page and developer styleguide stays private', async ({
  request,
}) => {
  for (const locale of locales) {
    const response = await request.get(`/${locale}/privacy`, { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    expect(response.headers().location).toMatch(new RegExp(`/${locale}/legal/privacy$`, 'u'));
    expect((await request.get(`/${locale}/styleguide`)).status()).toBe(404);
  }
  expect((await request.get('/styleguide')).status()).toBe(404);
});

test('accounts require login and example nicknames are not public fan records', async ({
  page,
  request,
}) => {
  for (const locale of locales) {
    await page.goto(`/${locale}/account`);
    await expect(page).toHaveURL(`/${locale}/auth/login`);
    expect((await request.get(`/${locale}/fans/preview-fan`)).status()).toBe(404);
  }
});

test('fan section routes stay reachable alongside public nickname profiles', async ({
  request,
}) => {
  for (const locale of locales) {
    for (const section of [
      'videos',
      'gallery',
      'contests',
      'map',
      'badges',
      'cam',
      'leaderboard',
      'of-the-month',
    ]) {
      expect((await request.get(`/${locale}/fans/${section}`)).status()).toBe(200);
    }
  }
});

test('short links and both legacy hosts preserve the query in one internal redirect', async ({
  request,
}) => {
  const short = await request.get('/go/music?from=instagram', { maxRedirects: 0 });
  expect(short.status()).toBe(307);
  expect(new URL(short.headers().location ?? '').pathname).toBe('/ru/music');
  expect(new URL(short.headers().location ?? '').search).toBe('?from=instagram');
  expect((await request.post('/go/music', { maxRedirects: 0 })).status()).toBe(405);
  expect((await request.get('/go/unknown', { maxRedirects: 0 })).status()).toBe(404);
  for (const host of ['greywiese.blog', 'www.greywiese.blog']) {
    const response = await request.get('/?from=instagram', { headers: { host }, maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(new URL(response.headers().location ?? '').pathname).toBe('/ru/courses');
    expect(new URL(response.headers().location ?? '').search).toBe('?from=instagram');
  }
});
