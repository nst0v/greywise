import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import polls from '../../messages/ru/polls.json' with { type: 'json' };
import ru from '../../messages/ru/questions.json' with { type: 'json' };
import uk from '../../messages/uk/questions.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

import type { BrowserContext } from '@playwright/test';

const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const file = path.resolve('.local', `questions-e2e-${randomUUID()}.json`);
const actors = z.array(z.object({ cookie: z.string() })).length(3);
let sessions: z.infer<typeof actors>;
function fixture(action: 'create' | 'delete') {
  execFileSync(
    'env',
    [
      'NODE_ENV=test',
      'PAYLOAD_JOBS_AUTORUN=false',
      process.execPath,
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/question-fixtures.ts',
      action,
      file,
    ],
    { timeout: 60000, stdio: 'pipe' },
  );
}
async function signIn(context: BrowserContext, index: number) {
  const value = sessions[index]?.cookie.split(';')[0]?.split('=')[1];
  if (!value) throw new Error('Missing fixture cookie');
  await context.addCookies([{ name: 'payload-token', value, url: origin }]);
}
test.use({
  actionTimeout: 10000,
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { origin },
});
test.setTimeout(120000);
test.beforeAll(async () => {
  await mkdir('.local', { recursive: true });
  fixture('create');
  sessions = actors.parse(JSON.parse(await readFile(file, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (sessions) fixture('delete');
  } finally {
    await rm(file, { force: true });
  }
});

test('the jump to questions follows the reader’s motion preference', async ({ page }) => {
  for (const [reducedMotion, behavior] of [
    ['no-preference', 'smooth'],
    ['reduce', 'instant'],
  ] as const) {
    await page.emulateMedia({ reducedMotion });
    await Promise.all([
      page.waitForResponse('**/api/questions/list?*'),
      page.goto('/ru/questions'),
    ]);
    const feed = page.getByRole('region', { name: ru.all, exact: true });
    await feed.evaluate((element) => {
      const scroll = element.scrollIntoView.bind(element);
      element.scrollIntoView = (options) => {
        if (typeof options === 'object') element.dataset.behavior = options.behavior;
        scroll(options);
      };
    });
    await page.getByRole('link', { name: ru.jump, exact: true }).click();
    await expect(feed).toHaveAttribute('data-behavior', behavior);
    await expect(feed.getByRole('navigation')).toBeInViewport({ ratio: 1 });
  }
});

test('the quota countdown unlocks the composer when the server restores a slot', async ({
  page,
}) => {
  await signIn(page.context(), 1);
  await page.clock.install();
  await page.route(
    '**/api/questions/list?*',
    async (route) => {
      const response = await route.fetch();
      const data = z.looseObject({ viewer: z.looseObject({}) }).parse(await response.json());
      const quota = { remaining: 0, next: new Date(Date.now() + 60_000).toISOString() };
      await route.fulfill({ response, json: { ...data, viewer: { ...data.viewer, quota } } });
    },
    { times: 1 },
  );
  await page.goto('/ru/questions');
  const form = page.getByRole('region', { name: ru.ask });
  const timer = form.getByRole('timer');
  const field = form.getByRole('textbox', { name: ru.write });
  await expect(timer).toHaveText(/\d+:\d{2}:\d{2}/u);
  await expect(form.locator('textarea')).toBeDisabled();
  const initial = await timer.innerText();
  await page.clock.fastForward(2500);
  await expect(timer).not.toHaveText(initial);
  await Promise.all([
    page.waitForResponse('**/api/questions/list?*'),
    page.clock.fastForward(65000),
  ]);
  await expect(timer).toBeHidden();
  await expect(field).toBeEnabled();
  await field.fill('А что было после?');
  await expect(form.getByRole('button', { name: ru.publish, exact: true })).toBeEnabled();
});

test('a fan keeps a question draft and a poll choice while filtering, then changes the vote', async ({
  page,
}) => {
  await signIn(page.context(), 1);
  await page.goto('/ru/questions');
  const main = page.getByRole('main');
  const panel = main.locator('#polls');
  await expect(panel).toBeVisible();
  const poll = panel.getByRole('article').filter({ hasNotText: polls.closed }).first();
  test.skip(!(await poll.count()), 'No open poll in the verification database');

  const field = main.locator('#ask').getByRole('textbox', { name: ru.write });
  const draft = 'Как ты выбираешь музыку для влога?';
  const options = poll.getByRole('radio');
  const vote = poll.getByRole('button', { name: polls.vote, exact: true });
  const latest = main
    .getByRole('navigation', { name: ru.tabs })
    .getByRole('link', { name: ru.new });
  await expect(vote).toBeDisabled();
  await expect(panel.getByRole('link', { name: polls.new })).toHaveCount(0);
  await field.fill(draft);
  await options.first().check();
  await latest.click();
  await expect(latest).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(
    (url) => url.pathname === '/ru/questions' && url.searchParams.get('tab') === 'new',
  );
  await expect(field).toHaveValue(draft);
  await expect(options.first()).toBeChecked();
  await vote.click();
  await expect(poll.getByRole('status')).toHaveText(polls.voted);
  await expect(field).toHaveValue(draft);

  await page.reload();
  await expect(options.first()).toBeChecked();
  const change = poll.getByRole('button', { name: polls.change, exact: true });
  await expect(change).toBeDisabled();
  await options.nth(1).check();
  await change.click();
  await expect(poll.getByRole('status')).toHaveText(polls.voted);
  await page.reload();
  await expect(options.nth(1)).toBeChecked();
  await expect(options.first()).not.toBeChecked();
  await expect(poll.getByText(polls.chosen, { exact: true })).toHaveCount(1);
  await expect(latest).toHaveAttribute('aria-current', 'page');
  await expect(field).toBeVisible();
});

test('one question across languages, fan likes and the official answer on a phone', async ({
  page,
}) => {
  const main = page.getByRole('main');
  const prompt = 'Как получилась эта фотография на окне?';
  const ukPrompt = 'А покажеш кадри до монтажу?';
  const missing: string[] = [];
  page.on('console', (entry) => {
    if (entry.text().includes('MISSING_MESSAGE')) missing.push(entry.text());
  });
  await page.goto('/ru/questions');
  await expect(main.getByRole('link', { name: ru.signIn })).toBeVisible();
  for (const width of [360, 768, 1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await signIn(page.context(), 0);
  await page.goto('/uk/questions');
  const ukForm = main.getByRole('region', { name: uk.ask });
  await expect(ukForm.getByText(uk.quota)).toContainText('2/2');
  await expect(ukForm.getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);
  await ukForm.getByRole('textbox', { name: uk.write }).fill(ukPrompt);
  await ukForm.getByRole('button', { name: uk.publish, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: uk.sent })).toBeInViewport();
  await expect(ukForm.locator('form').getByText(uk.sent)).toHaveCount(0);
  await expect(ukForm.getByText(uk.quota)).toContainText('1/2');

  await page.goto('/ru/questions');
  const ruForm = main.getByRole('region', { name: ru.ask });
  const field = ruForm.getByRole('textbox', { name: ru.write });
  const publish = ruForm.getByRole('button', { name: ru.publish, exact: true });
  const quota = ruForm.getByText(ru.quota);
  await expect(quota).toContainText('1/2');
  await expect(ruForm.getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);
  await field.fill(prompt);
  const box = await field.boundingBox();
  const action = await publish.boundingBox();
  if (!box || !action) throw new Error('Missing question controls');
  expect(action.width).toBeGreaterThanOrEqual(44);
  expect(action.height).toBeGreaterThanOrEqual(44);
  expect(action.x).toBeGreaterThanOrEqual(box.x);
  expect(action.y).toBeGreaterThanOrEqual(box.y);
  expect(action.x + action.width).toBeLessThanOrEqual(box.x + box.width);
  expect(action.y + action.height).toBeLessThanOrEqual(box.y + box.height);
  await publish.click();
  const toast = page.getByRole('status').filter({ hasText: ru.sent });
  await expect(toast).toBeInViewport();
  await expect(ruForm.locator('form').getByText(ru.sent)).toHaveCount(0);
  await expect(quota).toContainText('0/2');
  await expect(ruForm.getByText(ru.reset)).toBeVisible();
  await expect(ruForm.getByRole('timer')).toHaveText(/\d+:\d{2}:\d{2}/u);
  await expect(ruForm.locator('textarea')).toBeDisabled();
  await expect(ruForm.locator('button[type="submit"]')).toBeDisabled();
  await expect(toast).toBeHidden({ timeout: 8000 });
  await main.getByRole('link', { name: ru.mine, exact: true }).click();
  await expect(main.getByRole('heading', { name: prompt })).toHaveAttribute('lang', 'ru');
  await expect(main.getByRole('heading', { name: ukPrompt })).toHaveAttribute('lang', 'uk');
  await main.getByRole('link', { name: prompt, exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/questions\/\d+$/u);
  const address = new URL(page.url()).pathname;
  await expect(main.getByRole('button', { name: ru.like })).toHaveCount(0);
  await signIn(page.context(), 1);
  await page.goto(address.replace('/ru/', '/uk/'));
  const like = main.getByRole('button', { name: new RegExp(uk.like, 'u') });
  const follow = main.getByRole('button', { name: uk.follow, exact: true });
  const hatch = like.locator('path[pathLength]');
  const tick = follow.locator('path[pathLength]');
  const share = main.getByRole('button', { name: uk.share });
  await expect(like).toHaveAttribute('aria-pressed', 'false');
  await expect(like).toHaveText('0');
  await expect(hatch).toHaveCSS('stroke-dashoffset', '1.05px');
  await expect(follow.getByText(uk.follow)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const before = await share.boundingBox();
  let releaseLike: () => void = () => undefined;
  const hold = new Promise<void>((resolve) => {
    releaseLike = resolve;
  });
  await page.route(
    '**/api/questions/like',
    async (route) => {
      await hold;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await like.click();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(like).toHaveText('1');
    await expect(like).toBeDisabled();
    await expect(follow).toBeEnabled();
    await follow.click();
    await expect(hatch).toHaveCSS('stroke-dashoffset', '0px');
    await expect(tick).toHaveCSS('stroke-dashoffset', '0px');
    await expect(follow.getByText(uk.follow)).toBeHidden();
    await expect(follow).toHaveCSS('width', '44px');
    expect(await share.boundingBox()).toEqual(before);
  } finally {
    releaseLike();
  }
  await expect(like).toBeEnabled();
  await expect(follow).toBeEnabled();
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/ru/questions?tab=new');
  const card = main.getByRole('article').filter({ hasText: prompt });
  const ruLike = card.getByRole('button', { name: ru.like });
  const ruFollow = card.getByRole('button', { name: ru.follow, exact: true });
  await expect(ruLike).toHaveAttribute('aria-pressed', 'true');
  await expect(ruFollow).toHaveAttribute('aria-pressed', 'true');
  await expectAccessible(page);
  await ruFollow.press('Enter');
  await expect(ruFollow.getByText(ru.follow)).toBeVisible();
  await expect(ruFollow.locator('svg')).toHaveCSS('transform', 'none');
  await expect(ruFollow).toBeFocused();
  await expect(ruLike).toHaveText('1');
  await ruLike.click();
  await expect(ruLike).toHaveText('0');
  await expect(ruLike).toHaveAttribute('aria-pressed', 'false');
  await page.route(
    '**/api/questions/follow',
    (route) => route.fulfill({ status: 429, json: { error: 'rateLimit' } }),
    { times: 1 },
  );
  await ruFollow.click();
  await expect(card.getByRole('alert')).toHaveText(ru.error);
  await expect(ruFollow).toHaveAttribute('aria-pressed', 'false');
  await expect(ruFollow.getByText(ru.follow)).toBeVisible();
  await ruFollow.click();
  await expect(ruFollow).toBeEnabled();
  await expect(ruFollow).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page.context(), 2);
  await page.goto(address);
  await main.getByRole('textbox', { name: ru.ru }).fill('Фотография сделана на таймер.');
  const translated = 'Камера стояла на підвіконні. Допоміг таймер.';
  await main.getByRole('textbox', { name: ru.uk }).fill(translated);
  await main.getByRole('button', { name: ru.sendReply }).click();
  await expect(main.getByText(ru.answer, { exact: true })).toBeVisible();
  await page.context().clearCookies();
  await page.goto('/uk/questions?tab=answered');
  const entry = main.getByRole('article').filter({ hasText: prompt });
  await expect(entry).toContainText(translated);
  await expect(entry.getByRole('button')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await expectAccessible(page);
  expect(missing).toEqual([]);
});
