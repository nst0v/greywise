import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/fanCam.json' with { type: 'json' };
import fans from '../../messages/ru/fans.json' with { type: 'json' };
import uk from '../../messages/uk/fanCam.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
  permissions: ['camera', 'microphone'],
});

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} Fan Cam explains denied permission and offers a local file`, async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    });
    const response = await page.goto(`/${locale}/fans/cam`);
    const policy = response?.headers()['permissions-policy'] ?? '';
    expect(policy).toContain('microphone=(self)');
    expect(policy).toContain('camera=(self)');
    expect(policy).toContain('geolocation=()');
    expect(policy).not.toContain('microphone=()');
    await expect(page.getByRole('heading', { name: copy.title, exact: true })).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByRole('button', { name: copy.open, exact: true })).toBeDisabled();
    await page.getByRole('checkbox', { name: copy.consent, exact: true }).click();
    await page.getByRole('button', { name: copy.open, exact: true }).click();
    await expect(page.getByRole('region', { name: copy.title }).getByRole('alert')).toHaveText(
      copy.failures.denied,
    );
    await expect(page.getByLabel(copy.choose)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expectAccessible(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `.local/fan-cam-${locale}-${testInfo.project.name}.png`,
      fullPage: true,
    });
  });
}

test('Fan Cam records locally, previews, retakes and opens the standard upload description', async ({
  page,
}) => {
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/fans/'))
      writes.push(request.url());
  });
  await page.goto('/ru/fans/cam');
  await page.getByRole('checkbox', { name: ru.consent, exact: true }).click();
  await page.getByRole('button', { name: ru.open, exact: true }).click();
  await expect(page.getByText(ru.ready, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ru.record, exact: true }).click();
  await expect(page.getByRole('button', { name: ru.stop, exact: true })).toBeVisible({
    timeout: 10000,
  });
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: ru.stop, exact: true }).click();
  await expect(page.getByRole('button', { name: ru.confirm, exact: true })).toBeEnabled();
  await expect(page.getByText(ru.preview, { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
  await page.getByRole('button', { name: ru.retake, exact: true }).click();
  await expect(page.getByText(ru.ready, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ru.record, exact: true }).click();
  await expect(page.getByRole('button', { name: ru.stop, exact: true })).toBeVisible({
    timeout: 10000,
  });
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: ru.stop, exact: true }).click();
  await page.getByRole('button', { name: ru.confirm, exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('textbox', { name: fans.caption, exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});
