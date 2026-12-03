import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';

import copy from '../../messages/ru/fans.json' with { type: 'json' };

import type { FanItem } from '@/modules/fan-uploads/client';
import type { BrowserContext, Page } from '@playwright/test';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), nickname: z.string(), cookie: z.string() })).length(3),
  contestId: z.number(),
  marker: z.string(),
  image: z.string(),
  video: z.string(),
});
let fixture: z.infer<typeof fixtureSchema>;
const fixtureFile = path.resolve('.local', `fan-uploads-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'process' | 'voting' | 'delete') {
  try {
    execFileSync(
      process.execPath,
      [
        '--loader=./tests/helpers/server-only-loader.mjs',
        '--import=tsx',
        'tests/helpers/fan-upload-fixtures.ts',
        action,
        fixtureFile,
      ],
      {
        timeout: 120000,
        stdio: 'pipe',
        env: { NODE_ENV: 'test', FFMPEG_PATH: env.FFMPEG_PATH, FFPROBE_PATH: env.FFPROBE_PATH },
      },
    );
  } catch (error) {
    const output = error && typeof error === 'object' ? Reflect.get(error, 'stdout') : undefined;
    throw new Error(
      `${error instanceof Error ? error.message : 'Fixture failed'}\n${Buffer.isBuffer(output) ? output.toString('utf8') : ''}`,
    );
  }
}
async function session(context: BrowserContext, index: number) {
  const token = fixture.users[index]?.cookie.split(';')[0]?.split('=')[1];
  if (!token) throw new Error('Missing fixture session.');
  await context.addCookies([
    { name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL },
  ]);
}
async function upload(page: Page, filename: string, caption: string, resume = false) {
  await page.getByRole('button', { name: copy.upload, exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel(copy.file, { exact: true }).setInputFiles(filename);
  await sheet.getByRole('button', { name: copy.next, exact: true }).click();
  await sheet.getByRole('textbox', { name: copy.caption, exact: true }).fill(caption);
  await sheet
    .getByRole('combobox', { name: copy.contestId, exact: true })
    .selectOption(String(fixture.contestId));
  await sheet.getByRole('button', { name: copy.next, exact: true }).click();
  await sheet.getByRole('checkbox', { name: copy.rights, exact: true }).check();
  const submitted = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/fans/submit') && response.request().method() === 'POST',
  );
  if (resume) {
    const firstPart = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).searchParams.get('partNumber') === '1',
    );
    await sheet.getByRole('button', { name: copy.send, exact: true }).click();
    await firstPart;
    await sheet.getByRole('button', { name: copy.pause, exact: true }).click();
    await expect(sheet.getByRole('alert')).toHaveText(copy.paused);
    await sheet.getByRole('button', { name: copy.resume, exact: true }).click();
  } else await sheet.getByRole('button', { name: copy.send, exact: true }).click();
  const response = await submitted;
  expect(response.ok(), await response.text()).toBe(true);
  const result = z
    .object({ id: z.number(), status: z.literal('pending') })
    .parse(await response.json());
  await expect(sheet.getByText(copy.sent)).toBeVisible();
  await sheet.getByRole('button', { name: copy.close, exact: true }).click();
  return result.id;
}
async function item(context: BrowserContext, id: number): Promise<FanItem> {
  const response = await context.request.get(`/api/fans/detail?id=${id}`);
  expect(response.ok(), await response.text()).toBe(true);
  return ((await response.json()) as { item: FanItem }).item;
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
test.setTimeout(180000);
test.use({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
});

test('new fan resumes an image, uploads video, receives moderation and another fan changes one contest vote', async ({
  page,
  browser,
}) => {
  const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
  const moderator = await browser.newContext({
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    extraHTTPHeaders: { origin },
  });
  const voter = await browser.newContext({
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    extraHTTPHeaders: { origin },
  });
  const anonymous = await browser.newContext({ baseURL: env.NEXT_PUBLIC_SITE_URL });
  try {
    await session(page.context(), 0);
    await session(voter, 1);
    await session(moderator, 2);
    const source = await readFile(fixture.image);
    expect((await sharp(source).metadata()).exif).toBeDefined();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 100,
      downloadThroughput: 2 * 1024 * 1024,
      uploadThroughput: 512 * 1024,
    });
    const parts: number[] = [];
    page.on('request', (request) => {
      if (request.method() === 'PUT') {
        const part = Number(new URL(request.url()).searchParams.get('partNumber'));
        if (part) parts.push(part);
      }
    });
    await page.goto('/ru/fans/gallery');
    const firstCaption = `Мой рисунок ${fixture.marker}`;
    const imageId = await upload(page, fixture.image, firstCaption, true);
    expect(parts.filter((part) => part === 1)).toHaveLength(1);
    expect(parts).toContain(2);
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    const videoCaption = `Мой кадр ${fixture.marker}`;
    const videoId = await upload(page, fixture.video, videoCaption);
    await page.goto('/ru/fans/mine');
    const ownImage = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: firstCaption, exact: true }) });
    await expect(ownImage.getByText(copy.pending, { exact: true })).toBeVisible();
    await page.goto(`/ru/fans/videos/${imageId}`);
    await expect(page.getByRole('heading', { name: firstCaption, exact: true })).toBeVisible();
    await expect(page.getByText(copy.pending, { exact: true })).toBeVisible();
    expect((await anonymous.request.get(`/api/fans/detail?id=${imageId}`)).ok()).toBe(false);
    fixtureCommand('process');
    const pending = await item(page.context(), imageId);
    expect(pending.status).toBe('pending');
    expect(pending.imageUrl).toBeTruthy();
    expect((await anonymous.request.get(pending.imageUrl ?? '')).ok()).toBe(false);
    expect((await voter.request.get(pending.imageUrl ?? '')).ok()).toBe(false);
    const original = await page.request.get(pending.originalUrl ?? '');
    expect(original.ok()).toBe(true);
    const clean = await sharp(await original.body()).metadata();
    expect(clean.exif).toBeUndefined();
    expect(clean.xmp).toBeUndefined();
    for (const id of [imageId, videoId]) {
      const response = await moderator.request.post('/api/fans/moderate', {
        data: { id, status: 'approved' },
      });
      expect(response.ok(), await response.text()).toBe(true);
    }
    const publicImage = await item(anonymous, imageId);
    const publicVideo = await item(anonymous, videoId);
    expect((await anonymous.request.get(publicImage.imageUrl ?? '')).ok()).toBe(true);
    const stream = await anonymous.request.get(publicVideo.videoUrl ?? '', {
      headers: { range: 'bytes=0-127' },
    });
    expect(stream.status()).toBe(206);
    expect(stream.headers()['content-type']).toBe('video/mp4');
    fixtureCommand('voting');
    const voterPage = await voter.newPage();
    await voterPage.goto(`/ru/fans/contests/${fixture.marker}`);
    await expect(
      voterPage.getByRole('heading', { name: `Кадр нашей песни ${fixture.marker}`, exact: true }),
    ).toBeVisible();
    expect((await item(voter, imageId)).caption).toBe(firstCaption);
    await voterPage.goto(`/ru/fans/videos/${imageId}`);
    await expect(voterPage.getByRole('heading', { name: firstCaption, exact: true })).toBeVisible();
    await voterPage.getByRole('button', { name: copy.vote, exact: true }).click();
    await expect(voterPage.getByText(copy.voted, { exact: true })).toBeVisible();
    await voterPage.goto(`/ru/fans/videos/${videoId}`);
    await expect(voterPage.getByRole('heading', { name: videoCaption, exact: true })).toBeVisible();
    await voterPage.getByRole('button', { name: copy.vote, exact: true }).click();
    await expect(voterPage.getByText(copy.voted, { exact: true })).toBeVisible();
    const contests = z
      .object({
        items: z.array(
          z.object({
            id: z.number(),
            votedUploadId: z
              .union([z.number(), z.object({ id: z.number() })])
              .nullable()
              .optional(),
          }),
        ),
      })
      .parse(await (await voter.request.get('/api/fans/contests')).json());
    const selected = contests.items.find(
      (contest) => contest.id === fixture.contestId,
    )?.votedUploadId;
    expect(typeof selected === 'number' ? selected : selected?.id).toBe(videoId);
    const newVote = await page.request.post('/api/fans/vote', {
      data: { contestId: fixture.contestId, uploadId: imageId },
    });
    expect(newVote.status()).toBe(403);
    const rejected = await moderator.request.post('/api/fans/moderate', {
      data: { id: videoId, status: 'rejected', reason: 'Проверка приватности в тесте' },
    });
    expect(rejected.ok()).toBe(true);
    expect((await anonymous.request.get(publicVideo.videoUrl ?? '')).ok()).toBe(false);
    expect((await anonymous.request.get(`/api/fans/detail?id=${videoId}`)).ok()).toBe(false);
    const ownRejected = await item(page.context(), videoId);
    expect(ownRejected.rejectedReason).toBe('Проверка приватности в тесте');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await moderator.close();
    await voter.close();
    await anonymous.close();
  }
});
