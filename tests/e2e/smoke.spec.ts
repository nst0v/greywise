import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

test('the default route opens the Russian shell without horizontal overflow', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/ru\/?$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page).toHaveTitle(ru.site.title);
  await expect(
    page.getByRole('banner').getByRole('link', { name: ru.site.name, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: ru.home.title, exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expectAccessible(page);
});

test('the Ukrainian shell has its own document language and accessible content', async ({
  page,
}) => {
  await page.goto('/uk');

  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page).toHaveTitle(uk.site.title);
  await expect(
    page.getByRole('banner').getByRole('link', { name: uk.site.name, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: uk.home.title, exact: true }),
  ).toBeVisible();
  await expectAccessible(page);
});

test('unknown routes and unpublished records return the localized not-found shell', async ({
  page,
}) => {
  const cases = [
    { path: '/ru/no-such-route', locale: 'ru', messages: ru },
    { path: '/uk/forum', locale: 'uk', messages: uk },
    { path: '/ru/shop/not-published', locale: 'ru', messages: ru },
  ] as const;
  for (const { path, locale, messages } of cases) {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(
      page.getByRole('heading', { level: 1, name: messages.notFound.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: messages.site.home, exact: true })).toBeVisible();
    await expectAccessible(page);
  }
});

test('Payload exposes its admin authentication screen', async ({ page }) => {
  await page.goto('/admin');

  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Войти|Увійти|Log in|Login|Создать|Створити|Create/i }),
  ).toBeVisible();
});

test('all dependency checks are healthy and requests have an id', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(response.status()).toBe(200);
  expect(response.headers()['x-request-id']).toBeTruthy();
  expect(await response.json()).toEqual({
    status: 'ok',
    checks: { db: 'ok', redis: 'ok', storage: 'ok' },
  });
});

test('raw buckets are not anonymously readable', async ({ request }) => {
  for (const bucket of ['media', 'private']) {
    const response = await request.get(`http://127.0.0.1:9000/${bucket}`);

    expect(response.status()).toBe(403);
  }
});

test('anonymous users cannot create staff or media through the API', async ({ request }) => {
  for (const collection of ['users', 'media']) {
    const data =
      collection === 'users'
        ? {
            email: 'unauthorized@example.invalid',
            password: 'synthetic-access-test-password',
            roles: ['admin'],
          }
        : { alt: 'Access control test fixture' };
    const response = await request.post(`/api/${collection}`, { data });

    expect([401, 403]).toContain(response.status());
  }
});
