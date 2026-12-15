import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import Redis from 'ioredis';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };
import { adminCredentialsFile, loginAdminRequest } from '../helpers/admin-login';
import { expectAccessible } from '../helpers/axe';
import { chooseBirthday } from '../helpers/registration';

import type { APIRequestContext, Page } from '@playwright/test';

const origin = { Origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin };
test.use({ extraHTTPHeaders: origin });

async function openSettings(page: Page, label: string) {
  const back = page.getByRole('button', { name: ru.backSettings, exact: true });
  if (await back.isVisible()) await back.click();
  await page
    .getByRole('navigation', { name: ru.settings, exact: true })
    .getByRole('button', { name: label, exact: true })
    .click();
  await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible();
}

async function waitForCredentialWindow() {
  const redis = new Redis(env.REDIS_URL);
  try {
    let cursor = '0';
    let remaining = 0;
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', 'auth:ip:*', 'COUNT', 100);
      cursor = next;
      for (const key of keys) remaining = Math.max(remaining, await redis.pttl(key));
    } while (cursor !== '0');
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining + 100));
  } finally {
    redis.disconnect();
  }
}

async function emailValue(
  request: APIRequestContext,
  email: string,
  extract: (html: string) => string | undefined,
) {
  let value: string | undefined;
  await expect
    .poll(
      async () => {
        const inbox = await request.get('http://127.0.0.1:8025/api/v1/messages', {
          headers: { Origin: 'http://127.0.0.1:8025' },
        });
        const messages = z
          .object({
            messages: z.array(
              z.object({ ID: z.string(), To: z.array(z.object({ Address: z.string() })) }),
            ),
          })
          .parse(await inbox.json());
        for (const message of messages.messages.filter((entry) =>
          entry.To.some((recipient) => recipient.Address === email),
        )) {
          const response = await request.get(`http://127.0.0.1:8025/api/v1/message/${message.ID}`, {
            headers: { Origin: 'http://127.0.0.1:8025' },
          });
          const body = z.object({ HTML: z.string() }).parse(await response.json());
          value = extract(body.HTML);
          if (value) return true;
        }
        return false;
      },
      { timeout: 90_000, intervals: [500, 1000, 2000] },
    )
    .toBe(true);
  if (!value) throw new Error('Missing account email content');
  return value;
}

function registrationCode(request: APIRequestContext, email: string) {
  return emailValue(request, email, (html) => />([0-9]{6})</u.exec(html)?.[1]);
}

async function fillRegistration(page: Page, locale: 'ru' | 'uk') {
  const copy = locale === 'ru' ? ru : uk;
  const email = `auth-${randomUUID()}@journeys.invalid`;
  const password = randomBytes(24).toString('base64url');
  const nickname = `fan_${randomBytes(4).toString('hex')}`;
  await page.goto(`/${locale}/auth/register`);
  const form = page.locator('main form');
  await form.locator('input[name="email"]').fill(email);
  await form.locator('input[name="nickname"]').fill(nickname);
  await chooseBirthday(page, locale);
  await form.locator('input[name="password"]').fill(password);
  await form.locator('input[name="passwordConfirm"]').fill(password);
  for (const name of [copy.consentPd, copy.consentRules]) {
    const consent = form.getByRole('checkbox', { name, exact: true });
    await expect(consent).not.toBeChecked();
    await consent.check();
  }
  return { email, password, nickname };
}

async function checkSession(page: Page, nickname: string, remember = false) {
  await expect(page.locator('main').getByText('@' + nickname, { exact: true })).toBeVisible();
  const cookie = (await page.context().cookies()).find((entry) => entry.name === 'payload-token');
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
  if (remember) expect(cookie?.expires).toBeGreaterThan(Date.now() / 1000 + 86_400);
}

function emailLink(request: APIRequestContext, email: string, pathname: string) {
  return emailValue(request, email, (html) => {
    const hrefs = [...html.matchAll(/href="([^"]+)"/gu)].map((match) =>
      match[1]?.replaceAll('&amp;', '&'),
    );
    return hrefs.find((href) => href && new URL(href).pathname.endsWith(pathname));
  });
}

test('staff credential forms never put secrets in the URL', async ({ page }) => {
  await page.goto('/admin/login', { waitUntil: 'commit' });
  await expect(
    page.locator('main form').filter({ has: page.locator('input[type="password"]') }),
  ).toHaveAttribute('method', 'post', { timeout: 45_000 });
});

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} credential forms prevent early submissions and keep secrets out of the URL`, async ({
    browser,
    baseURL,
  }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    try {
      for (const mode of ['login', 'register', 'forgot', 'reset']) {
        await page.goto(`/${locale}/auth/${mode}`);
        const form = page.locator('main form');
        await expect(form).toHaveAttribute('method', 'post');
        await expect(form.locator('button[type="submit"]')).toBeDisabled();
      }
    } finally {
      await page.close();
    }
  });

  test(`${locale} Telegram login uses the browser-bound flow with strict CSP`, async ({
    page,
    baseURL,
  }) => {
    const challenge = 'a'.repeat(48);
    const widgetRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('https://telegram.org/js/telegram-widget.js'))
        widgetRequests.push(request.url());
    });
    await page.route('**/api/auth/config', (route) =>
      route.fulfill({
        json: {
          telegramBotUsername: 'synthetic_portal_bot',
          vk: false,
        },
      }),
    );
    await page.route('**/api/auth/telegram-start', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ locale, link: false });
      await route.fulfill({
        json: {
          ok: true,
          challenge,
          url: new URL(`/${locale}/auth/login?telegramChallenge=${challenge}`, baseURL).toString(),
        },
      });
    });
    await page.route('**/api/auth/telegram-poll', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ locale, challenge });
      await route.fulfill({ json: { ok: true, pending: true } });
    });
    const response = await page.goto(`/${locale}/auth/login`);
    expect(response?.headers()['content-security-policy']).toContain('script-src ');
    expect(response?.headers()['content-security-policy']).not.toContain("'unsafe-eval'");
    const control = page.getByRole('button', { name: copy.telegramDeepLink, exact: true });
    await expect(control).toBeVisible();
    const polling = page.waitForRequest('**/api/auth/telegram-poll');
    await control.click();
    await polling;
    await expect(page).toHaveURL(
      new RegExp(`/${locale}/auth/login\\?telegramChallenge=${challenge}$`, 'u'),
    );
    await expect(page.getByRole('status').filter({ hasText: copy.telegramWaiting })).toBeVisible();
    await expect(page.locator('script[src*="telegram-widget.js"]')).toHaveCount(0);
    expect(widgetRequests).toEqual([]);
  });

  test(`${locale} auth pages have accessible forms and no horizontal overflow`, async ({
    page,
  }) => {
    for (const mode of ['login', 'register', 'forgot', 'reset', 'verify']) {
      await page.goto(`/${locale}/auth/${mode}`);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (mode === 'register')
        await expect(page.getByLabel(copy.email, { exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await expectAccessible(page);
    }
  });
}

test('Ukrainian registration rejects mismatched passwords and a wrong code before opening the account', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  await waitForCredentialWindow();
  const { email, password, nickname } = await fillRegistration(page, 'uk');
  const repeat = page.locator('main input[name="passwordConfirm"]');
  const send = page.getByRole('button', { name: uk.sendCode, exact: true });
  await repeat.fill(password + 'x');
  await send.click();
  await expect(
    page.getByRole('alert').filter({ hasText: uk.errors.passwordMismatch }),
  ).toBeVisible();
  await repeat.fill(password);
  await send.click();
  const field = page.getByLabel(uk.registrationCode, { exact: true });
  await expect(field).toBeFocused({ timeout: 15_000 });
  await expect(page.locator('main form')).toHaveAttribute('method', 'post');
  await expect(field).toHaveAttribute('autocomplete', 'one-time-code');
  await expect(field).toHaveAttribute('inputmode', 'numeric');
  await expect(page.getByRole('button', { name: uk.resendDelay })).toBeDisabled();
  await expectAccessible(page);
  const code = await registrationCode(request, email);
  await field.fill(code === '000000' ? '000001' : '000000');
  const confirm = page.getByRole('button', { name: uk.verifyEmail, exact: true });
  await confirm.click();
  await expect(page.getByRole('alert').filter({ hasText: uk.errors.invalidCode })).toBeVisible();
  expect((await page.context().cookies()).some((cookie) => cookie.name === 'payload-token')).toBe(
    false,
  );
  await field.fill(code);
  await confirm.click();
  await expect(page).toHaveURL('/uk/account', { timeout: 15_000 });
  await checkSession(page, nickname);
  await expect(page.locator('[data-social-edit="instagram"] img')).toHaveAttribute(
    'data-filled',
    'false',
  );
  await page.locator('main').getByRole('button', { name: uk.logout, exact: true }).click();
  await expect(page).toHaveURL('/uk');
  await page.goto('/uk/account');
  await expect(page).toHaveURL('/uk/auth/login');
  await page.getByLabel(uk.email, { exact: true }).fill(email);
  await page.getByLabel(uk.password, { exact: true }).fill(password);
  await page.getByLabel(uk.remember, { exact: true }).check();
  await page.getByRole('button', { name: uk.signIn, exact: true }).click();
  await expect(page).toHaveURL('/uk/account');
  await checkSession(page, nickname, true);
});

test('Russian registration opens a private account, with avatar, export, deletion and reactivation', async ({
  page,
  request,
  playwright,
  baseURL,
}) => {
  test.setTimeout(180_000);
  // Both browser projects share the real IP budget; wait for its window without resetting it.
  await waitForCredentialWindow();
  const { email, password, nickname } = await fillRegistration(page, 'ru');
  const instagram = 'photo_' + nickname;
  await page.locator('main input[name="instagram"]').fill('@' + instagram);
  await page.getByRole('combobox', { name: ru.gender }).click();
  await page.getByRole('option', { name: ru.genderFemale }).click();
  const started = Date.now();
  await page.getByRole('button', { name: ru.sendCode, exact: true }).click();
  const field = page.getByLabel(ru.registrationCode, { exact: true });
  await expect(field).toBeVisible({ timeout: 15_000 });
  await field.fill(await registrationCode(request, email));
  await page.getByRole('button', { name: ru.verifyEmail, exact: true }).click();
  await expect(page).toHaveURL('/ru/account', { timeout: 15_000 });
  await checkSession(page, nickname);
  await expect(page.locator('[data-social-edit="instagram"] img')).toHaveAttribute(
    'data-filled',
    'true',
  );
  const registrationMs = Date.now() - started;
  await test.info().attach('email-registration-timing', {
    body: JSON.stringify({ project: test.info().project.name, registrationMs }),
    contentType: 'application/json',
  });
  expect(registrationMs).toBeLessThan(60_000);
  expect((await request.get(`/ru/fans/${nickname}`)).status()).toBe(404);
  await openSettings(page, ru.profileTitle);
  await expect(page.getByLabel(ru.nickname, { exact: true })).toHaveValue(nickname);
  const birthDate = page.getByLabel(ru.birthDate, { exact: true });
  await expect(birthDate).toHaveValue('2000-02-29');
  await expect(birthDate).not.toBeEditable();
  await expect(page.getByLabel(ru.instagram, { exact: true })).toHaveValue(instagram);
  const medal = page
    .getByRole('region', { name: ru.mySocials })
    .getByText('Привязан Instagram', { exact: true });
  await expect(medal).toBeVisible();
  await expect(medal.locator('img')).toHaveAttribute('src', '/icons/awards/linked-instagram.webp');
  await expect(page.getByRole('combobox', { name: ru.gender })).toHaveText(ru.genderFemale);
  await page.getByLabel(ru.bio, { exact: true }).fill('Слушаю музыку и рисую.');
  await page.getByRole('button', { name: ru.save, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: ru.saved })).toBeVisible();
  await openSettings(page, ru.privacyTitle);
  await page.getByRole('switch', { name: ru.publicProfile, exact: true }).check();
  await page.getByRole('switch', { name: ru.showUploads, exact: true }).check();
  await page.getByRole('button', { name: ru.save, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: ru.saved })).toBeVisible();
  const back = page.getByRole('button', { name: ru.backSettings, exact: true });
  if (await back.isVisible()) await back.click();
  await page.getByRole('button', { name: ru.editAvatar, exact: true }).click();
  const avatar = await sharp({
    create: { width: 256, height: 128, channels: 3, background: { r: 77, g: 77, b: 36 } },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel(ru.avatar, { exact: true })
    .setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: avatar });
  await page.getByRole('button', { name: ru.saveAvatar, exact: true }).click();
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: ru.saved }),
  ).toBeVisible();
  await page.goto(`/ru/fans/${nickname}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nickname);
  await expect(page.locator('main')).not.toContainText(instagram);
  await expect(page.locator('main')).not.toContainText('2000-02-29');
  await expect(page.getByText('Слушаю музыку и рисую.', { exact: true })).toBeVisible();
  await expect(page.getByText(ru.posts, { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('main img')
        .first()
        .evaluate(
          (element) =>
            element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await expectAccessible(page);
  await page.goto('/ru/account');
  await openSettings(page, ru.dataTitle);
  await page.getByRole('button', { name: ru.export, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: ru.exportRequested })).toBeVisible();

  const administrator = await playwright.request.newContext({ baseURL, extraHTTPHeaders: origin });
  try {
    const credentials = z
      .object({ email: z.email(), password: z.string() })
      .parse(JSON.parse(await readFile(adminCredentialsFile, 'utf8')));
    await loginAdminRequest(administrator, credentials);
    expect((await administrator.get('/api/payload-jobs/run?limit=25&queue=default')).ok()).toBe(
      true,
    );
    const downloadLink = await emailLink(request, email, '/api/account/export-download');
    const download = await request.get(downloadLink);
    expect(download.ok()).toBe(true);
    expect(download.headers()['content-type']).toBe('application/zip');
    const archive = await download.body();
    expect(archive.subarray(0, 4).toString('hex')).toBe('504b0304');
    expect(archive.includes(Buffer.from('account.json'))).toBe(true);
    expect(archive.includes(Buffer.from('.webp'))).toBe(true);
    expect(archive.includes(Buffer.from('"hash":'))).toBe(false);
  } finally {
    await administrator.dispose();
  }

  await page.getByText(ru.removeAccount, { exact: true }).click();
  await page.getByLabel(ru.deleteConfirm, { exact: true }).check();
  await page.getByRole('button', { name: ru.delete, exact: true }).click();
  await expect(page).toHaveURL('/ru/auth/login');
  expect((await request.get(`/ru/fans/${nickname}`)).status()).toBe(404);
  await page.getByLabel(ru.email, { exact: true }).fill(email);
  await page.getByLabel(ru.password, { exact: true }).fill(password);
  await page.getByRole('button', { name: ru.signIn, exact: true }).click();
  await expect(page).toHaveURL('/ru/account');
  await checkSession(page, nickname);
  await openSettings(page, ru.profileTitle);
  await expect(page.getByLabel(ru.nickname, { exact: true })).toHaveValue(nickname);
  await expect(birthDate).toHaveValue('2000-02-29');
  await expect(page.getByLabel(ru.instagram, { exact: true })).toHaveValue(instagram);
});
