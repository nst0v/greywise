import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  threads: z.array(z.number()),
  category: z.number(),
  marker: z.string(),
});
const filename = path.resolve('.local', `safety-e2e-${randomUUID()}.json`);
let fixture: z.infer<typeof schema>;
function command(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/safety-fixtures.ts',
      action,
      filename,
    ],
    { timeout: 120000, stdio: 'pipe', env: { ...process.env, NODE_ENV: 'test' } },
  );
}
test.beforeAll(async () => {
  command('create');
  fixture = schema.parse(JSON.parse(await readFile(filename, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (fixture) command('delete');
  } finally {
    await rm(filename, { force: true });
  }
});
test.setTimeout(240000);
test.use({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { origin: env.NEXT_PUBLIC_SITE_URL },
});
test('moderator resolves ten reports from a phone in under three minutes', async ({
  page,
  context,
}) => {
  const token = fixture.users[2]?.cookie.split(';')[0]?.split('=')[1];
  if (!token) throw new Error('Missing moderator session');
  await context.addCookies([
    { name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL },
  ]);
  await page.goto('/admin/moderation');
  await expect(page.getByRole('heading', { name: 'Бережная модерация' })).toBeVisible();
  const started = Date.now();
  await page.getByLabel('Фильтр причин').selectOption('hate');
  await page.getByRole('button', { name: 'Обновить очередь', exact: true }).click();
  const reports = page.getByRole('article').filter({ hasText: fixture.marker });
  await expect(reports).toHaveCount(10);
  await reports.first().getByRole('button', { name: 'Открыть контекст' }).click();
  await expect(page.getByText('Рядом в разговоре', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const targets = await page
    .getByRole('main', { name: 'Бережная модерация' })
    .locator('button, select, summary, a')
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.getBoundingClientRect().height > 0)
        .every((element) => element.getBoundingClientRect().height >= 44),
    );
  expect(targets).toBe(true);
  for (const report of await reports.all()) await report.getByRole('checkbox').check();
  await page.getByLabel('Шаблон ответа').selectOption({ label: 'Травля и дискриминация' });
  await page.getByRole('button', { name: 'Скрыть', exact: true }).last().click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText(
    'Решение сохранено. Участники получат ответ.',
  );
  const durationMs = Date.now() - started;
  await test.info().attach('phone-resolution-time', {
    body: Buffer.from(JSON.stringify({ reports: 10, durationMs })),
    contentType: 'application/json',
  });
  expect(durationMs).toBeLessThan(180000);
  await expect(page.getByRole('article').filter({ hasText: fixture.marker })).toHaveCount(0);
  await page.screenshot({ path: '.local/safety-moderation-390.png', fullPage: true });
  const reporter = fixture.users[1]?.cookie.split(';')[0] ?? '';
  const response = await page.request.get('/api/safety/mine', { headers: { cookie: reporter } });
  expect(response.ok()).toBe(true);
  const mine = z
    .object({
      reports: z.array(z.object({ status: z.string(), resolution: z.string().nullable() })),
    })
    .parse(await response.json());
  expect(mine.reports).toHaveLength(10);
  expect(
    mine.reports.every(
      (report) => report.status === 'resolved' && report.resolution?.includes('приховали'),
    ),
  ).toBe(true);
});
