import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/chat.json' with { type: 'json' };
import uk from '../../messages/uk/chat.json' with { type: 'json' };

import type { Locator, Page } from '@playwright/test';

function bounds(dock: Locator) {
  return dock.evaluate((node) => {
    const { width, height, bottom, right } = node.getBoundingClientRect();
    return { width, height, bottom, right };
  });
}

async function drag(page: Page, edge: string, dx: number, dy: number, touch = false) {
  const grip = page.locator(`[data-chat-resize="${edge}"]`);
  const { x, y } = await grip.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  if (touch) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + dx, y: y + dy }],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

test('the chat stays anchored when dragging edges and restores its own size after reopening', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile');
  await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 });
  await page.goto('/ru/journal');
  const dock = page.locator('[data-chat]');
  const grip = dock.getByRole('button', { name: ru.resize });
  await expect(grip).toBeVisible();
  const initial = await bounds(dock);
  await page.evaluate(() => document.fonts.ready);
  const pageSize = await page.locator('main').boundingBox();
  await drag(page, 'left', -24, -18);
  expect(await bounds(dock)).toEqual({ ...initial, width: initial.width + 24 });
  await drag(page, 'top', 16, -60);
  const intermediate = { ...initial, width: initial.width + 24, height: initial.height + 60 };
  expect(await bounds(dock)).toEqual(intermediate);
  await drag(page, 'corner', -32, -122, mobile);
  const changed = {
    ...intermediate,
    width: intermediate.width + 32,
    height: intermediate.height + 122,
  };
  await expect.poll(() => bounds(dock)).toEqual(changed);
  await expect(dock.getByRole('region', { name: ru.history })).toBeVisible();
  expect(await page.locator('main').boundingBox()).toEqual(pageSize);
  await dock.getByRole('button', { name: ru.expand }).click();
  await expect(grip).toBeHidden();
  await page.getByRole('button', { name: ru.restore }).click();
  await expect(grip).toBeVisible();
  await expect.poll(() => bounds(dock)).toEqual(changed);
  await dock.getByRole('button', { name: ru.close }).click();
  await dock.getByRole('button', { name: ru.open }).click();
  await expect.poll(() => bounds(dock)).toEqual(changed);
  await page.goto('/uk/journal');
  const reset = dock.getByRole('button', { name: uk.resize });
  await expect(reset).toBeVisible();
  expect(await bounds(dock)).toEqual(changed);
  await reset.click();
  expect(await bounds(dock)).toEqual(initial);
});

test('keyboard control and short screens keep the close button and window in view', async ({
  page,
}) => {
  await page.goto('/ru/journal');
  const dock = page.locator('[data-chat]');
  const grip = dock.getByRole('button', { name: ru.resize });
  await expect(grip).toBeVisible();
  const original = await bounds(dock);
  await grip.press('ArrowLeft');
  await grip.press('ArrowUp');
  expect(await bounds(dock)).toEqual({
    ...original,
    width: original.width + 16,
    height: original.height + 16,
  });
  await grip.press('Home');
  expect(await bounds(dock)).toEqual(original);
  await grip.press('Enter');
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 390 });
  await expect(dock).toBeInViewport({ ratio: 0.99 });
  await expect(dock.getByRole('button', { name: ru.close })).toBeInViewport({ ratio: 0.99 });
  if (size) await page.setViewportSize(size);
  await expect.poll(async () => (await bounds(dock)).height).toBeGreaterThan(original.height);
  await grip.press('Home');
  expect(await bounds(dock)).toEqual(original);
});

test('resizing keeps the message being read in place and cancelling releases the handle', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      json: {
        viewer: { id: null, canPost: false, canModerate: false },
        slow: false,
        entries: Array.from({ length: 20 }, (_, index) => ({
          id: 20 - index,
          author: 7,
          nickname: 'frame.reader',
          createdAt: new Date(Date.UTC(2020, 0, 1, 1, 20 - index)).toISOString(),
          text: 'Кто видел новый ролик? Смотрю уже второй раз. Хочу узнать, где сняли последний кадр.',
          language: 'ru',
          isOfficial: false,
          pending: false,
        })),
      },
    }),
  );
  await page.goto('/ru/journal');
  const dock = page.locator('[data-chat]');
  const history = dock.getByRole('region', { name: ru.history });
  const message = history.locator('[data-message="8"]');
  await expect(message).toBeAttached();
  await message.evaluate((node) => {
    const list = node.parentElement;
    if (list)
      list.scrollTop += node.getBoundingClientRect().top - list.getBoundingClientRect().top + 8;
  });
  const offset = () =>
    message.evaluate((node) =>
      Math.round(
        node.getBoundingClientRect().top - (node.parentElement?.getBoundingClientRect().top ?? 0),
      ),
    );
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('greywiese:chat')))
    .toContain('"id":8');
  const startingOffset = await offset();
  const movement = async () => Math.abs((await offset()) - startingOffset);
  await drag(page, 'corner', -140, -60);
  await expect.poll(movement).toBeLessThanOrEqual(1);
  const grip = dock.getByRole('button', { name: ru.resize });
  const original = await bounds(dock);
  await grip.evaluate((node) =>
    node.addEventListener(
      'pointerdown',
      (event) => {
        if (event instanceof PointerEvent)
          node.setAttribute('data-pointer', String(event.pointerId));
      },
      { once: true },
    ),
  );
  await grip.hover();
  await page.mouse.down();
  const id = Number(await grip.getAttribute('data-pointer'));
  await page.mouse.move(
    original.right - original.width + 90,
    original.bottom - original.height + 70,
  );
  expect((await bounds(dock)).width).toBeLessThan(original.width);
  await grip.evaluate(
    (node, pointerId) =>
      node.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: true })),
    id,
  );
  expect(await grip.evaluate((node, value) => node.hasPointerCapture(value), id)).toBe(false);
  await page.mouse.up();
  expect(await bounds(dock)).toEqual(original);
  await expect.poll(movement).toBeLessThanOrEqual(1);
});
