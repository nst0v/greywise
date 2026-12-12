import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/presentation.json' with { type: 'json' };
import uk from '../../messages/uk/presentation.json' with { type: 'json' };
import { presentationStorageKey, tourRoutes } from '../../src/modules/presentation/visits';

for (const locale of ['ru', 'uk'] as const) {
  const copy = locale === 'ru' ? ru : uk;
  test(`${locale} five-stop phone tour is skippable and finishes within two minutes`, async ({
    page,
  }) => {
    test.skip(test.info().project.name.endsWith('1280'), 'Phone presentation journey');
    const started = Date.now();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(`/${locale}?tour=1`);
    const dialog = page.getByRole('dialog');
    for (const [index, title] of [
      copy.tourFansTitle,
      copy.tourVipTitle,
      copy.tourShopTitle,
      copy.tourAdminTitle,
      copy.tourLanguageTitle,
    ].entries()) {
      await expect(page).toHaveURL(
        new RegExp(`/${locale}${tourRoutes[index] ?? ''}\\?tour=${index + 1}$`),
      );
      await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
      await expect(dialog.getByRole('button', { name: copy.tourSkip })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (index === 0 || index === 4) {
        const audit = await new AxeBuilder({ page }).analyze();
        expect(audit.violations).toEqual([]);
      }
      if (index === 4) {
        await page.goBack();
        await expect(dialog.getByRole('heading', { name: copy.tourAdminTitle })).toBeVisible();
        await dialog.getByRole('button', { name: copy.tourNext, exact: true }).click();
        await expect(dialog.getByRole('heading', { name: copy.tourLanguageTitle })).toBeVisible();
      }
      await dialog
        .getByRole('button', { name: index === 4 ? copy.tourFinish : copy.tourNext, exact: true })
        .click();
    }
    await expect(dialog).not.toBeVisible();
    expect(Date.now() - started).toBeLessThan(120_000);
    expect(errors).toEqual([]);
    await page.goto(`/${locale}?tour=1`);
    await page.getByRole('button', { name: copy.tourSkip }).click();
    await expect(dialog).not.toBeVisible();
  });

  test(`${locale} first visit can be dismissed and interests persist`, async ({ page }) => {
    test.skip(!test.info().project.name.startsWith('light-390'), 'One phone flow per locale');
    await page.goto(`/${locale}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: copy.welcomeTitle })).toBeVisible();
    await dialog.getByRole('checkbox').first().click();
    await dialog.getByRole('button', { name: copy.later }).click();
    await expect(dialog).not.toBeVisible();
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').interests,
        presentationStorageKey,
      ),
    ).toEqual(['music']);
    await page.reload();
    await expect(dialog).not.toBeVisible();
  });
}

test('install nudge waits for the third visit and invokes the browser prompt', async ({ page }) => {
  test.skip(test.info().project.name !== 'light-390', 'One controlled browser capability check');
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        welcomed: true,
        visits: sessionStorage.getItem('polish:third-visit') === 'true' ? 2 : 1,
        lastVisit: Date.now() - 31 * 60 * 1000,
      }),
    );
  }, presentationStorageKey);
  await page.goto('/ru');
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').visits,
        presentationStorageKey,
      ),
    )
    .toBe(2);
  async function signalInstall() {
    await page.evaluate(() => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => {
          sessionStorage.setItem('polish:install-requested', 'true');
        },
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      });
      dispatchEvent(event);
    });
  }
  await signalInstall();
  await expect(page.getByRole('heading', { name: ru.installTitle })).not.toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('polish:third-visit', 'true'));
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').visits,
        presentationStorageKey,
      ),
    )
    .toBe(3);
  await signalInstall();
  await expect(page.getByRole('heading', { name: ru.installTitle })).toBeVisible();
  await page.getByRole('button', { name: ru.install, exact: true }).click();
  await expect(page.getByRole('heading', { name: ru.installTitle })).not.toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('polish:install-requested'))).toBe(
    'true',
  );
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '{}').installDismissed,
      presentationStorageKey,
    ),
  ).toBe(true);
});

test('first-post prompt sends a guest through sign-in', async ({ page }) => {
  test.skip(test.info().project.name !== 'light-390', 'Guest first-post entry');
  await page.goto('/ru/community');
  await page.locator('main nav button[aria-expanded]').click();
  await page.getByText(ru.firstPostTitle, { exact: true }).click();
  await page.getByRole('link', { name: ru.firstPostAction, exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/auth\/login\?returnTo=%2Fru%2Fcommunity%3Fcompose%3D1$/u);
});

test('invalid tour query values do not open a tour', async ({ page }) => {
  test.skip(test.info().project.name !== 'light-390', 'Bounded query flags');
  await page.addInitScript(
    (key) => localStorage.setItem(key, JSON.stringify({ welcomed: true })),
    presentationStorageKey,
  );
  for (const value of ['0', '6', 'unexpected']) {
    await page.goto(`/ru?tour=${value}`);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  }
});
