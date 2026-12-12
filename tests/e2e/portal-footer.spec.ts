import { expect, test } from '@playwright/test';

import { ownLanguageLabels } from '@/i18n/messages';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };

test('language changes before saving and retries without losing the fragment', async ({ page }) => {
  const gate = new AbortController();
  const wait = new Promise((resolve) => gate.signal.addEventListener('abort', resolve));
  let attempts = 0;
  await page.route('**/api/locale', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ locale: 'uk' });
    if (++attempts === 1) {
      await wait;
      return route.fulfill({ status: 503 });
    }
    await route.fulfill({ status: 204 });
  });
  await page.goto('/ru');
  const footer = page.getByRole('contentinfo');
  const link = footer.getByRole('link', { name: ownLanguageLabels.uk.label, exact: true });
  await expect(page.locator('[data-chat]')).toBeVisible();
  await page.evaluate(() => {
    location.hash = 'main-content';
  });
  await expect(link).toHaveAttribute('href', '/uk#main-content');
  const documents: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(request.url());
  });
  try {
    await link.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page).toHaveURL('/uk#main-content');
  } finally {
    gate.abort();
  }
  const retry = footer.getByRole('button', { name: uk.localeSwitcher.failed });
  await retry.click();
  await expect.poll(() => attempts).toBe(2);
  await expect(retry).toHaveCount(0);
  expect(documents).toEqual([]);
});

for (const [locale, copy] of Object.entries({ ru, uk })) {
  test(
    locale + ' footer keeps support and preferences accessible above the chat',
    async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/' + locale);
      const footer = page.getByRole('contentinfo');
      await expect(page.locator('[data-chat]')).toBeVisible();
      for (const path of ['/help', '/account/safety']) {
        const link = footer.locator(`a[href="/${locale}${path}"]`);
        await link.click({ trial: true });
        expect(
          await link.evaluate((node) => node.getBoundingClientRect().height),
        ).toBeGreaterThanOrEqual(44);
      }
      for (const group of [copy.footer.portal, copy.navigation.fans]) {
        await expect(footer.getByRole('heading', { name: group, exact: true })).toBeVisible();
      }
      if (await page.getByTestId('demo-notice').isVisible()) {
        await expect(footer.locator('.cookie-notice')).toHaveCount(0);
        await expect(footer.getByRole('button', { name: copy.cookies.settings })).toHaveCount(0);
      } else {
        await footer.getByRole('button', { name: copy.cookies.requiredOnly }).click();
        await expect(footer.locator('.cookie-notice')).toBeHidden();
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const settings = footer.getByRole('button', { name: copy.cookies.settings });
        await settings.click();
        const dialog = page.getByRole('dialog', { name: copy.cookies.settings });
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: copy.cookies.close }).click();
        await expect(dialog).toBeHidden();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
        page.viewportSize()?.width,
      );
      await expect(footer).toHaveCount(1);
    },
  );
}
