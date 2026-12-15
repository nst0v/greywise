import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/chat.json' with { type: 'json' };
import uk from '../../messages/uk/chat.json' with { type: 'json' };

import type { ChatHistory } from '@/modules/chat/model';
import type { Locator } from '@playwright/test';

test.beforeEach(async ({ page, isMobile }) => {
  if (!isMobile) return;
  await page.addInitScript(() => {
    // Keep the user's choice on subsequent reloads and language switches.
    const key = 'greywiese:chat-mode';
    if (localStorage.getItem(key) === null) localStorage.setItem(key, 'window');
  });
});

function messageGap(message: Locator) {
  return message.evaluate((row) => {
    const name = row.querySelector('strong bdi');
    const body = row.querySelector('p');
    if (!name || !body) throw new Error('Missing chat author or message');
    return body.getBoundingClientRect().top - name.getBoundingClientRect().bottom;
  });
}

async function sampleToggle(button: Locator) {
  return button.evaluate(async (control) => {
    if (!(control instanceof HTMLButtonElement)) throw new Error('Missing chat control');
    control.click();
    // Radix attaches the mobile dialog in a separate commit.
    for (let frame = 0; frame < 30; frame++) {
      await new Promise(requestAnimationFrame);
      const panel =
        document.querySelector('[role="dialog"]') ?? document.querySelector('[data-chat]');
      const animation = panel?.getAnimations()[0];
      if (!panel || !(animation?.effect instanceof KeyframeEffect)) continue;
      const { duration, easing } = animation.effect.getComputedTiming();
      const frames = animation.effect
        .getKeyframes()
        .map(({ clipPath, transform }) => ({ clipPath, transform }));
      animation.pause();
      animation.currentTime = Number(duration) / 2;
      const top = panel.getBoundingClientRect().top;
      animation.finish();
      return { duration, easing, frames, top };
    }
    throw new Error('Missing chat transition');
  });
}

test('restoring reverses the expansion in one smooth transition', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: isMobile ? 390 : 1440, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/ru');
  const dock = page.locator('[data-chat]');
  const expand = dock.getByRole('button', { name: ru.expand });
  await expect(expand).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const start = await dock.evaluate((node) => node.getBoundingClientRect().top);
  const opening = await sampleToggle(expand);
  const panel = isMobile ? page.getByRole('dialog', { name: ru.title }) : dock;
  const end = await panel.evaluate((node) => node.getBoundingClientRect().top);
  const closing = await sampleToggle(panel.getByRole('button', { name: ru.restore }));
  expect(opening.duration).toBe(300);
  expect(closing.duration).toBe(opening.duration);
  expect(closing.easing).toBe(opening.easing);
  expect(closing.frames).toEqual(opening.frames.reverse());
  for (const step of [opening, closing]) {
    expect(step.top).toBeGreaterThan(end);
    expect(step.top).toBeLessThan(start);
  }
  await expect(expand).toBeFocused();
  expect(await dock.evaluate((node) => node.getAnimations().length)).toBe(0);
  expect(await dock.evaluate((node) => node.getBoundingClientRect().top)).toBe(start);
});

test('message taps and keyboard replies keep the draft and leave actions independent', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile');
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  const mine = {
    author: 21,
    nickname: 'reader.one',
    text: 'Уже слышали?',
    language: 'ru',
    createdAt: new Date().toISOString(),
    isOfficial: false,
    pending: false,
  } as const;
  const latest = { ...mine, id: 4, text: 'Что слушаете?' };
  const history: ChatHistory = {
    viewer: { id: mine.author, canPost: true, canModerate: false },
    slow: false,
    entries: [
      latest,
      { ...mine, id: 3, pending: true, text: 'А где концерт?' },
      { ...mine, id: 2, author: 22, nickname: 'reader.two', text: 'Да, вчера' },
      { ...mine, id: 1 },
    ],
  };
  await page.route('**/api/chat', (route) =>
    route.fulfill({ json: route.request().method() === 'POST' ? { pending: false } : history }),
  );
  await page.route('**/api/chat/events', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' }),
  );
  await page.goto(mobile ? '/ru' : '/ru/journal#chat');
  const panel = mobile ? page.getByRole('dialog', { name: ru.title }) : page.locator('[data-chat]');
  const field = panel.getByRole('textbox', { name: ru.placeholder });
  const quote = panel.locator('form blockquote');
  const own = panel.locator('[data-message="1"]');
  const other = panel.locator('[data-message="2"]');
  const pending = panel.locator('[data-message="3"]');
  if (mobile) {
    await page.locator('[data-chat]').getByRole('button', { name: ru.quote }).tap();
    await expect(field).toBeFocused();
    await expect(quote).toContainText(latest.text);
    await field.press('Escape');
  }
  await expect(field).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const gap = await messageGap(own);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(8);
  expect(Math.abs(gap - (await messageGap(other)))).toBeLessThan(1);
  await expect(own.getByRole('button')).toHaveCount(1);
  await expect(pending.locator('[data-reply]')).toHaveCount(0);
  await pending.locator('p').click();
  await expect(quote).toHaveCount(0);
  await other.getByRole('button', { name: ru.options }).click();
  await panel.getByRole('button', { name: ru.dismiss }).click();
  await expect(quote).toHaveCount(0);

  if (!mobile) {
    const text = own.locator('p');
    const box = await text.boundingBox();
    if (!box) throw new Error('Missing chat message');
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toContain('Уже');
    await expect(quote).toHaveCount(0);
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
  }

  const draft = 'Помню эту песню';
  await field.fill(draft);
  const name = own.locator('strong bdi');
  if (mobile) await name.tap();
  else await name.click();
  await expect(field).toBeFocused();
  await expect(quote).toContainText(mine.nickname);
  await expect(quote).toContainText(mine.text);
  await field.press('Escape');
  await expect(quote).toHaveCount(0);
  await expect(field).toHaveValue(draft);
  const target = other.getByRole('button', { name: ru.quote });
  await expect(target).toHaveAccessibleName(/reader\.two.*Да, вчера/u);
  for (const key of ['Enter', 'Space']) {
    await target.press(key);
    await expect(field).toBeFocused();
    await expect(quote).toContainText('reader.two');
    await panel.getByRole('button', { name: ru.cancel }).click();
    await expect(quote).toHaveCount(0);
    await expect(field).toHaveValue(draft);
  }

  if (await page.locator('[data-demo-site]').count()) {
    await page.clock.fastForward(6000);
    const demo = panel.locator('[data-chat-demo]').first();
    expect(Math.abs(gap - (await messageGap(demo)))).toBeLessThan(1);
    await demo.locator('p').click();
    await expect(quote).toContainText('@mira.slow');
    const sent = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/chat'),
    );
    await panel.getByRole('button', { name: ru.send }).click();
    const payload: unknown = (await sent).postDataJSON();
    expect(payload).toMatchObject({ text: '@mira.slow ' + draft });
    expect(payload).not.toHaveProperty('replyTo');
  }
});

test('chat window closes, stays off across languages and expands without losing drafts', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile');
  const width = mobile ? 360 : 1440;
  const height = 800;
  await page.setViewportSize({ width, height });
  let requests = 0;
  await page.route('**/api/chat', async (route) => {
    requests++;
    await route.fulfill({
      json: {
        entries: [],
        slow: false,
        viewer: { id: 21, canPost: true, canModerate: false },
      } satisfies ChatHistory,
    });
  });
  await page.route('**/api/chat/events', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' }),
  );
  await page.goto('/ru');
  const dock = page.locator('[data-chat]');
  await expect(dock).toHaveAttribute('data-chat', 'window');
  await expect(dock.getByText(ru.empty)).toBeVisible();
  const bounds = await dock.boundingBox();
  expect(
    bounds &&
      bounds.x > 0 &&
      bounds.y > 0 &&
      bounds.x + bounds.width < width &&
      bounds.y + bounds.height < height,
  ).toBeTruthy();
  expect(await page.evaluate(() => getComputedStyle(document.body).paddingRight)).toBe('0px');
  await dock.getByRole('button', { name: ru.close }).click();
  await expect(dock.getByRole('button', { name: ru.open })).toBeFocused();
  requests = 0;
  await page.goto('/uk');
  const reopen = dock.getByRole('button', { name: uk.open });
  await expect(reopen).toBeVisible();
  expect(requests).toBe(0);
  await reopen.press('Enter');
  const expand = dock.getByRole('button', { name: uk.expand });
  await expect(expand).toBeFocused();
  await expand.press('Enter');
  const panel = mobile ? page.getByRole('dialog', { name: uk.title }) : dock;
  const field = panel.getByRole('textbox', { name: uk.placeholder });
  await expect(field).toBeVisible();
  const expanded = await panel.evaluate(async (element) => {
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
    const header = document.querySelector('.site-header');
    if (!header) throw new Error('Missing site header');
    const { top, bottom } = element.getBoundingClientRect();
    return { gap: top - header.getBoundingClientRect().bottom, bottom };
  });
  expect(expanded.gap).toBeCloseTo(80, 1);
  expect(expanded.bottom).toBeCloseTo(height, 1);
  if (!mobile) {
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingRight)).toBe('0px');
  }
  await field.fill('Повернуся до розмови');
  if (mobile) {
    await page.setViewportSize({ width, height: 360 });
    await expect(field).toBeInViewport({ ratio: 0.99 });
    await expect(panel.getByRole('button', { name: uk.send })).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize({ width, height });
  }
  await panel.getByRole('button', { name: uk.restore }).click();
  await expect(expand).toBeFocused();
  await expand.press('Enter');
  await expect(field).toHaveValue('Повернуся до розмови');
  await page.keyboard.press('Escape');
  await expect(expand).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(reopen).toBeFocused();
});

test('a closed chat requests a count without content and clears the badge on open', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let histories = 0;
  let unread = 0;
  await page.route(/\/api\/chat\?unread=\d+$/u, async (route) => {
    unread++;
    await route.fulfill({ json: { viewer: null, latest: 47, count: 2 } });
  });
  await page.route('**/api/chat', async (route) => {
    histories++;
    await route.fulfill({
      json: {
        slow: false,
        viewer: { id: null, canPost: false, canModerate: false },
        entries: [],
      } satisfies ChatHistory,
    });
  });
  await page.route('**/api/chat/events', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' }),
  );
  await page.goto('/ru');
  const dock = page.locator('[data-chat]');
  await expect(dock.getByText(ru.empty)).toBeVisible();
  await dock.getByRole('button', { name: ru.close }).click();
  const badge = dock.locator('#chat-unread');
  await expect(badge).toBeVisible();
  expect(unread).toBe(1);
  const old = histories;
  await page.reload();
  await expect(badge).toBeVisible();
  expect(histories).toBe(old);
  await dock.getByRole('button', { name: ru.open }).click();
  await expect(badge).toHaveCount(0);
  await expect(dock.getByText(ru.empty)).toBeVisible();
  expect(histories).toBeGreaterThan(old);
});

for (const [locale, copy] of Object.entries({ ru, uk })) {
  test(`the demo dialogue arrives gradually and stays local in ${locale}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    const writes: string[] = [];
    await page.route('**/api/chat', (route) => {
      if (route.request().method() !== 'GET') writes.push(route.request().method());
      return route.fulfill({
        json: {
          entries: [],
          slow: false,
          viewer: { id: null, canPost: false, canModerate: false },
        } satisfies ChatHistory,
      });
    });
    await page.goto(`/${locale}`);
    const dock = page.locator('[data-chat]');
    const lines = page.locator('[data-chat-demo]');
    await expect(dock.getByText(copy.empty)).toBeVisible();
    if (!(await page.locator('[data-demo-site]').count())) {
      await dock.getByRole('button', { name: copy.expand }).click();
      await page.clock.fastForward(200000);
      await expect(page.getByText(copy.empty)).toBeVisible();
      await expect(lines).toHaveCount(0);
      expect(writes).toEqual([]);
      return;
    }

    await dock.getByRole('button', { name: copy.close }).click();
    await expect(dock.getByRole('button', { name: copy.open })).toBeVisible();
    await page.clock.fastForward(44000);
    await expect(dock.locator('#chat-unread')).toBeVisible();
    await dock.getByRole('button', { name: copy.open }).click();
    await dock.getByRole('button', { name: copy.expand }).click();
    await expect(lines).toHaveCount(6);
    await expect(lines.first()).toContainText('Кто за поездку в Грецию?');
    await page.clock.fastForward(80000);
    await expect(lines.nth(15)).toBeAttached();
    const history = page.getByRole('region', { name: copy.history });
    await history.evaluate((node) => node.scrollTo(0, 0));
    const latest = page.getByRole('button', { name: copy.latest });
    await expect(latest).toBeVisible();
    await page.clock.fastForward(70000);
    await expect(lines).toHaveCount(24);
    await expect(lines.first()).toBeInViewport();
    await latest.click();
    await expect(lines.last()).toBeInViewport();
    await expect(lines.last()).toContainText('Поняла, беру тот же карандаш');
    await expect(lines.getByText(copy.demo, { exact: true })).toHaveCount(24);
    await expect(lines.getByRole('button')).toHaveCount(0);
    await page.clock.fastForward(200000);
    await expect(lines).toHaveCount(24);
    expect(writes).toEqual([]);
  });
}
