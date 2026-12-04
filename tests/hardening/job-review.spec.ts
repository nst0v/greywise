import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

const schema = z.object({
  email: z.email().endsWith('.invalid'),
  queue: z.string().startsWith('hardening-job-review-'),
  marker: z.string().startsWith('hardening-failure-'),
  userId: z.number(),
  jobId: z.number(),
  cookie: z.string().min(1),
});
test.setTimeout(180_000);
const filename = path.resolve('.local', `job-review-${randomUUID()}.json`);
let fixture: z.infer<typeof schema>;

function command(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/job-review-fixtures.ts',
      action,
      filename,
    ],
    {
      timeout: 90_000,
      stdio: 'pipe',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        NODE_OPTIONS: '--max-old-space-size=768',
        PAYLOAD_JOBS_AUTORUN: 'false',
      },
    },
  );
}

test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'light-390') return;
  await mkdir(path.dirname(filename), { recursive: true });
  command('create');
  fixture = schema.parse(JSON.parse(await readFile(filename, 'utf8')));
});
test.afterAll(async ({}, info) => {
  if (info.project.name !== 'light-390') return;
  try {
    await readFile(filename);
  } catch (error) {
    if (error && typeof error === 'object' && Reflect.get(error, 'code') === 'ENOENT') return;
    throw error;
  }
  command('delete');
  await rm(filename);
});

test('artist reviews a failed job on phone with read-only controls and strict CSP', async ({
  page,
  context,
}, info) => {
  test.skip(
    info.project.name !== 'light-390',
    'The failed-job phone check owns one exact fixture.',
  );
  const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
  const cookie = fixture.cookie.split(';')[0] ?? '';
  const equals = cookie.indexOf('=');
  await context.addCookies([
    {
      name: cookie.slice(0, equals),
      value: cookie.slice(equals + 1),
      url: origin,
      httpOnly: true,
      sameSite: 'Lax',
      secure: origin.startsWith('https:'),
    },
  ]);
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const failures = JSON.parse(
        document.documentElement.dataset.jobReviewCsp ?? '[]',
      ) as unknown[];
      failures.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI.split('?')[0],
      });
      document.documentElement.dataset.jobReviewCsp = JSON.stringify(failures);
    });
  });
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.name));
  const identity = await context.request.get('/api/users/me', { headers: { origin } });
  expect(identity.status()).toBe(200);
  expect(await identity.json()).toMatchObject({ user: { id: fixture.userId, roles: ['artist'] } });
  const endpoint = `/api/payload-jobs/${fixture.jobId}`;
  const read = await context.request.get(endpoint, { headers: { origin } });
  expect(read.status()).toBe(200);
  expect(await read.json()).toMatchObject({
    id: fixture.jobId,
    queue: fixture.queue,
    hasError: true,
    totalTried: 3,
  });
  const filter = new URLSearchParams({ 'where[queue][equals]': fixture.queue });
  await page.goto(`/admin/collections/payload-jobs?${filter}`);
  await expect(page.locator('#action-create')).toHaveCount(0);
  await page.locator(`a[href^="/admin/collections/payload-jobs/${fixture.jobId}"]`).first().click();
  await expect(page).toHaveURL(
    new RegExp(`/admin/collections/payload-jobs/${fixture.jobId}(?:\\?|$)`, 'u'),
  );
  await expect(page.locator('.field-type.json-field.read-only pre#field-input')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('#field-error')).toContainText(fixture.marker);
  expect(
    await page
      .locator('#field-error')
      .evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
  ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await expect(page.locator('input#field-hasError')).toBeChecked();
  await expect(page.locator('input#field-hasError')).toBeDisabled();
  await expect(page.locator('#action-save, #action-delete, #action-create')).toHaveCount(0);

  const patch = await context.request.patch(endpoint, {
    headers: { origin },
    data: { totalTried: 99 },
  });
  expect(patch.status()).toBe(403);
  const remove = await context.request.delete(endpoint, { headers: { origin } });
  expect(remove.status()).toBe(403);
  const preserved = await context.request.get(endpoint, { headers: { origin } });
  expect(preserved.status()).toBe(200);
  expect(await preserved.json()).toMatchObject({
    hasError: true,
    totalTried: 3,
    queue: fixture.queue,
  });
  expect(await page.evaluate(() => document.documentElement.dataset.jobReviewCsp ?? '[]')).toBe(
    '[]',
  );
  expect(pageErrors).toEqual([]);
});
