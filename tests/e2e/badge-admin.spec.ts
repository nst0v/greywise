import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

const fixtureSchema = z.object({
  artistId: z.number(),
  fanId: z.number(),
  fanNickname: z.string(),
  artistCookie: z.string(),
  badgeCode: z.string(),
});
let fixture: z.infer<typeof fixtureSchema>;
const fixtureFile = path.resolve('.local', `badge-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/badge-fixtures.ts',
      action,
      fixtureFile,
    ],
    { timeout: 120000, stdio: 'pipe', env: { NODE_ENV: 'test' } },
  );
}
test.beforeAll(async () => {
  fixtureCommand('create');
  fixture = fixtureSchema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (fixture) fixtureCommand('delete');
  } finally {
    await rm(fixtureFile, { force: true });
  }
});

test('artist creates and manually awards a badge from a phone', async ({ page, context }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  const pair = fixture.artistCookie.split(';')[0] ?? '';
  const separator = pair.indexOf('=');
  const origin = new URL(env.NEXT_PUBLIC_SITE_URL);
  await context.addCookies([
    {
      name: pair.slice(0, separator),
      value: pair.slice(separator + 1),
      domain: origin.hostname,
      path: '/',
      httpOnly: true,
      secure: origin.protocol === 'https:',
      sameSite: 'Lax',
    },
  ]);
  await page.goto('/admin/collections/badges/create?locale=ru');
  await page.locator('input[name="code"]').fill(fixture.badgeCode);
  await page.locator('input[name="title"]').fill('Наш общий вечер');
  const builder = page.getByTestId('badge-criteria-builder');
  await expect(builder).toBeVisible();
  await builder.getByRole('combobox', { name: 'Тип условия', exact: true }).selectOption('manual');
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/badges',
  );
  await page.locator('#action-save').click();
  const response = await created;
  expect(response.ok()).toBe(true);
  const result = z
    .object({
      doc: z.object({ id: z.number(), criteria: z.object({ type: z.literal('manual') }) }),
    })
    .parse(await response.json());
  await page.goto('/admin/collections/badges?locale=ru');
  const form = page.getByTestId('badge-manual-form');
  await form.locator('input[name="query"]').fill(fixture.fanNickname);
  await form.getByRole('button', { name: 'Показать', exact: true }).click();
  await form.locator('select[name="badgeId"]').selectOption(String(result.doc.id));
  await form.locator('select[name="userId"]').selectOption(String(fixture.fanId));
  await form.locator('select[name="action"]').selectOption('award');
  const awarded = page.waitForResponse(
    (reply) =>
      reply.request().method() === 'POST' && new URL(reply.url()).pathname === '/api/badges/manual',
  );
  await form.getByTestId('badge-manual-submit').click();
  const award = await awarded;
  expect(award.ok()).toBe(true);
  expect(
    z.object({ ok: z.literal(true), awardId: z.number() }).parse(await award.json()).awardId,
  ).toBeGreaterThan(0);
  await expect(page.getByTestId('badge-manual-status')).toContainText(/\S/u);
  const width = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(width.document).toBeLessThanOrEqual(width.viewport);
});
