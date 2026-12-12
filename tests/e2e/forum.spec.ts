import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/forum.json' with { type: 'json' };
import uk from '../../messages/uk/forum.json' with { type: 'json' };
import ukSafety from '../../messages/uk/safety.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

import type { BrowserContext } from '@playwright/test';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), nickname: z.string(), cookie: z.string() })).length(3),
  video: z.object({ id: z.number(), thread: z.number() }),
  marker: z.string(),
});
let fixture: z.infer<typeof fixtureSchema>;
const fixtureFile = path.resolve('.local', `forum-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/forum-fixtures.ts',
      action,
      fixtureFile,
    ],
    {
      timeout: 60000,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test', PAYLOAD_JOBS_AUTORUN: 'false' },
    },
  );
}
async function session(context: BrowserContext, index: number) {
  const user = fixture.users[index];
  const token = user?.cookie.split(';')[0]?.split('=')[1];
  if (!token) throw new Error('Missing forum session.');
  await context.addCookies([
    { name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL },
  ]);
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
test.setTimeout(120000);
test.use({
  viewport: { width: 360, height: 800 },
  extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
});

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} forum categories and search fit 360 px`, async ({ page }) => {
    await page.goto(`/${locale}/community`);
    await expect(page.getByRole('heading', { name: copy.title, exact: true })).toBeVisible();
    const sections = page.getByRole('navigation', { name: copy.categories });
    const toggle = sections.getByRole('button', { name: copy.all });
    await toggle.click();
    expect(await sections.getByRole('link').count()).toBeGreaterThanOrEqual(7);
    await expect(sections.getByRole('link', { name: copy.all, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await toggle.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('combobox', { name: copy.language })).toHaveValue('');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expectAccessible(page);
    await page.screenshot({ path: `.local/forum-${locale}-list-360.png`, fullPage: true });
    await page.goto(`/${locale}/search?q=${fixture.marker}`);
    await expect(page.getByRole('heading', { name: copy.search, exact: true })).toBeVisible();
    await expect(
      page.getByRole('link', { name: `Видеовстреча ${fixture.marker}`, exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('three fans create a thread, nested replies, mentions and reactions; linked video opens', async ({
  page,
  browser,
}) => {
  const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
  const second = await browser.newContext({
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    viewport: { width: 360, height: 800 },
    extraHTTPHeaders: { origin },
  });
  const artist = await browser.newContext({
    baseURL: env.NEXT_PUBLIC_SITE_URL,
    viewport: { width: 360, height: 800 },
    extraHTTPHeaders: { origin },
  });
  try {
    await session(page.context(), 0);
    await session(second, 1);
    await session(artist, 2);
    const title = `Песня для дороги ${fixture.marker}`;
    await page.goto('/ru/community/music');
    await page.getByRole('button', { name: ru.newThread, exact: true }).click();
    const composer = page.getByRole('dialog');
    const privateDraft = 'Черновик первого участника';
    await composer.getByRole('textbox', { name: ru.body }).fill(privateDraft);
    const firstId = fixture.users[0]?.id;
    await expect
      .poll(() =>
        page.evaluate((id) => localStorage.getItem(`forum-draft:${id}:ru:new:new`), firstId),
      )
      .toContain(privateDraft);
    await composer.getByRole('button', { name: ru.close, exact: true }).click();
    await session(page.context(), 1);
    await page.goto('/ru/community/music');
    await page.getByRole('button', { name: ru.newThread, exact: true }).click();
    await expect(composer.getByRole('textbox', { name: ru.body })).toHaveValue('');
    await composer.getByRole('button', { name: ru.close, exact: true }).click();
    await session(page.context(), 0);
    await page.goto('/ru/community/music');
    await page.getByRole('button', { name: ru.newThread, exact: true }).click();
    await expect(composer.getByRole('textbox', { name: ru.body })).toHaveValue(privateDraft);
    await composer.getByRole('textbox', { name: ru.threadTitle }).fill(title);
    await composer
      .getByRole('textbox', { name: ru.body })
      .fill('Слушаю **эту песню** по дороге домой.');
    const photo = await sharp({
      create: { width: 48, height: 48, channels: 3, background: { r: 77, g: 77, b: 36 } },
    })
      .png()
      .toBuffer();
    await composer
      .locator('input[type=file]')
      .setInputFiles({ name: 'forum-photo.png', mimeType: 'image/png', buffer: photo });
    await expect(composer.getByRole('img', { name: ru.imageAlt })).toBeVisible();
    await expectAccessible(page);
    await page.screenshot({ path: '.local/forum-composer-360.png', fullPage: true });
    await composer.getByRole('button', { name: ru.preview, exact: true }).click();
    await expect(composer.locator('strong')).toHaveText('эту песню');
    await composer.getByRole('button', { name: ru.send, exact: true }).click();
    await expect(page).toHaveURL(/\/ru\/community\/t\/\d+-discussion/u);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.locator('main img').first()).toBeVisible();
    await expect
      .poll(async () =>
        page
          .locator('main img')
          .first()
          .evaluate((element) => element instanceof HTMLImageElement && element.naturalWidth > 0),
      )
      .toBe(true);
    await page.getByRole('button', { name: ru.edit, exact: true }).first().click();
    const editor = page.getByRole('dialog');
    await expect(editor.getByRole('textbox', { name: ru.body })).toHaveValue(
      'Слушаю **эту песню** по дороге домой.',
    );
    await editor
      .getByRole('button', { name: ru.removeImage.replace('{number}', '1'), exact: true })
      .click();
    await editor.getByRole('button', { name: ru.save, exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('main img')).toHaveCount(0);
    await page.getByRole('button', { name: ru.edit, exact: true }).first().click();
    await expect(editor.getByRole('textbox', { name: ru.body })).toHaveValue(
      'Слушаю **эту песню** по дороге домой.',
    );
    await editor.getByRole('button', { name: ru.close, exact: true }).click();
    const url = page.url();
    const threadId = Number(url.match(/\/t\/(\d+)/u)?.[1]);
    const heart = page.getByRole('button', { name: `${ru.heart}: 0`, exact: true }).first();
    let failNextReaction = true;
    await page.route('**/api/forum/reaction', (route) => {
      if (!failNextReaction) return route.continue();
      failNextReaction = false;
      return route.fulfill({
        status: 503,
        body: JSON.stringify({ error: 'unavailable' }),
        contentType: 'application/json',
      });
    });
    await heart.click();
    await expect(heart).toBeEnabled({ timeout: 10000 });
    await expect(
      page.getByRole('button', { name: `${ru.heart}: 0`, exact: true }).first(),
    ).toHaveAttribute('aria-pressed', 'false');
    await page
      .getByRole('button', { name: `${ru.heart}: 0`, exact: true })
      .first()
      .click();
    await expect(
      page.getByRole('button', { name: `${ru.heart}: 1`, exact: true }).first(),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: ru.follow, exact: true }).click();
    await expect(page.getByRole('button', { name: ru.unfollow, exact: true })).toBeVisible();
    const secondPage = await second.newPage();
    await secondPage.goto(url.replace('/ru/', '/uk/'));
    await secondPage.getByRole('button', { name: uk.moreActions, exact: true }).first().click();
    await expect(
      secondPage.getByRole('dialog').getByRole('button', { name: ukSafety.report }),
    ).toBeVisible();
    await secondPage.keyboard.press('Escape');
    await expect(secondPage.getByRole('dialog')).toHaveCount(0);
    await secondPage.getByRole('button', { name: uk.reply, exact: true }).first().click();
    const secondComposer = secondPage.getByRole('dialog');
    const artistNickname = fixture.users[2]?.nickname;
    if (!artistNickname) throw new Error('Missing artist.');
    await secondComposer
      .getByRole('textbox', { name: uk.body })
      .fill(`Мені ця пісня нагадує обійми @${artistNickname}`);
    await expect(secondComposer.getByRole('list', { name: uk.mentions })).toBeVisible();
    await secondComposer
      .getByRole('list', { name: uk.mentions })
      .getByRole('button', { name: `@${artistNickname}` })
      .click();
    await secondComposer.getByRole('button', { name: uk.send, exact: true }).click();
    await expect(secondPage.getByRole('dialog')).toHaveCount(0);
    await expect(
      secondPage
        .locator('#forum-replies')
        .getByText('Мені ця пісня нагадує обійми', { exact: false }),
    ).toBeVisible();
    const artistPage = await artist.newPage();
    await artistPage.goto(url);
    const reply = artistPage
      .locator('article')
      .filter({ hasText: 'Мені ця пісня нагадує обійми' })
      .last();
    await reply.getByRole('button', { name: ru.reply, exact: true }).click();
    await artistPage
      .getByRole('dialog')
      .getByRole('textbox', { name: ru.body })
      .fill('Спасибо, что слушаешь. Мне близко это чувство.');
    await artistPage
      .getByRole('dialog')
      .getByRole('button', { name: ru.send, exact: true })
      .click();
    await expect(artistPage.getByRole('dialog')).toHaveCount(0);
    await expect(
      artistPage
        .locator('#forum-replies')
        .getByText('Спасибо, что слушаешь. Мне близко это чувство.', { exact: true }),
    ).toBeVisible();
    await expect(artistPage.getByText(ru.official, { exact: true }).first()).toBeVisible();
    const detailResponse = await artistPage.request.get(
      `/api/forum/thread?id=${threadId}&locale=ru`,
    );
    const detail = z
      .object({
        posts: z.array(
          z.object({ id: z.number(), depth: z.number(), parent: z.number().nullable() }),
        ),
      })
      .parse(await detailResponse.json());
    const nested = detail.posts.find((post) => post.depth === 1);
    expect(nested?.parent).toBeTruthy();
    await page.goto(`/ru/search?q=${encodeURIComponent('обійми')}`);
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
    await page.goto(`/ru/search?q=${encodeURIComponent('дороги')}`);
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
    await page.goto(`/ru/community/t/${fixture.video.thread}-discussion`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `Видеовстреча ${fixture.marker}`,
    );
    await expect(
      page
        .locator('main')
        .getByRole('link', { name: new RegExp(`Видеовстреча ${fixture.marker}`) }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expectAccessible(page);
  } finally {
    await second.close();
    await artist.close();
  }
});
