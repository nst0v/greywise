import { expect, test } from '@playwright/test';

import ruContent from '../../messages/ru/content.json' with { type: 'json' };
import ru from '../../messages/ru/design.json' with { type: 'json' };
import uk from '../../messages/uk/design.json' with { type: 'json' };

import type { Page } from '@playwright/test';

type CameraProbe = { requests: number; stops: number; deny: boolean; resolve?: () => void };
declare global {
  interface Window {
    cameraProbe?: CameraProbe;
  }
}

async function mockCamera(page: Page, deny = false, defer = false) {
  await page.addInitScript(
    ({ shouldDeny, shouldDefer }) => {
      const probe: CameraProbe = { requests: 0, stops: 0, deny: shouldDeny };
      Object.defineProperty(window, 'cameraProbe', { value: probe });
      const mediaDevices = navigator.mediaDevices;
      Object.defineProperty(mediaDevices, 'getUserMedia', {
        configurable: true,
        value: () => {
          probe.requests += 1;
          if (probe.deny) return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
          const canvas = document.createElement('canvas');
          canvas.width = 16;
          canvas.height = 16;
          const stream = canvas.captureStream(1);
          for (const track of stream.getTracks()) {
            const stop = track.stop.bind(track);
            track.stop = () => {
              probe.stops += 1;
              stop();
            };
          }
          return shouldDefer
            ? new Promise<MediaStream>((resolve) => {
                probe.resolve = () => resolve(stream);
              })
            : Promise.resolve(stream);
        },
      });
    },
    { shouldDeny: deny, shouldDefer: defer },
  );
}

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} FAQ answers and audience choices work with a keyboard and reduced motion`, async ({
    page,
  }) => {
    await page.goto(`/styleguide?locale=${locale}`);
    const faq = page.locator('.chat-faq').first();
    const first = faq.getByRole('button', { name: copy.question1, exact: true });
    const second = faq.getByRole('button', { name: copy.question2, exact: true });
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect(faq.locator('.chat-turn')).toHaveCount(0);
    await second.focus();
    await page.keyboard.press('Enter');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect(faq.locator('[data-chat-answer-accessible]')).toHaveText(copy.answer2);
    await expect(faq.locator('[data-chat-answer-visual]')).toHaveText(copy.answer2);
    await expect(faq.locator('.chat-typing, form')).toHaveCount(0);
    await expect(second).toBeFocused();
    await expect(faq.getByText(copy.supportUnavailable, { exact: true })).toBeVisible();
    const animated = await faq.locator('.chat-answer').evaluate((node) => {
      const styles = getComputedStyle(node);
      return Number.parseFloat(styles.animationDuration);
    });
    expect(animated).toBeLessThan(0.01);

    const checkbox = page
      .locator('[data-sample="course"]')
      .getByRole('checkbox', { name: copy.interest1, exact: true });
    await checkbox.focus();
    await page.keyboard.press('Space');
    await expect(checkbox).toBeChecked();
    await page.keyboard.press('Space');
    await expect(checkbox).not.toBeChecked();
  });
}

test('camera waits for an explicit action and stops its stream when closed', async ({ page }) => {
  await mockCamera(page);
  await page.goto('/styleguide');
  expect(await page.evaluate(() => window.cameraProbe?.requests)).toBe(0);
  const camera = page.locator('.viewfinder').first();
  await camera.getByRole('button', { name: ru.camera, exact: true }).click();
  await expect(camera.getByRole('status')).toHaveText(ru.cameraPreview);
  expect(await page.evaluate(() => window.cameraProbe?.requests)).toBe(1);
  await expect(camera.locator('video')).toBeVisible();
  await camera.getByRole('button', { name: ru.close, exact: true }).click();
  await expect(camera.locator('video')).toHaveCount(0);
  expect(await page.evaluate(() => window.cameraProbe?.stops)).toBe(1);
  await expect(camera.getByRole('button', { name: ru.camera, exact: true })).toBeEnabled();
  await expect(camera.locator('time')).toHaveText('00:00');
});

test('changing the styleguide language unmounts the camera and stops its stream', async ({
  page,
}) => {
  await mockCamera(page);
  await page.goto('/styleguide');
  const camera = page.locator('.viewfinder').first();
  await camera.getByRole('button', { name: ru.camera, exact: true }).click();
  await expect(camera.getByRole('status')).toHaveText(ru.cameraPreview);
  await page.locator('.design-language-nav').getByRole('link', { name: 'UA', exact: true }).click();
  await expect(page).toHaveURL(/locale=uk/);
  await expect.poll(() => page.evaluate(() => window.cameraProbe?.stops)).toBe(1);
  await expect(
    page.locator('.viewfinder').first().getByRole('button', { name: uk.camera, exact: true }),
  ).toBeEnabled();
  expect(await page.evaluate(() => window.cameraProbe?.requests)).toBe(1);
});

test('a camera permission result arriving after unmount is stopped immediately', async ({
  page,
}) => {
  await mockCamera(page, false, true);
  await page.goto('/styleguide');
  await page
    .locator('.viewfinder')
    .first()
    .getByRole('button', { name: ru.camera, exact: true })
    .click();
  await expect.poll(() => page.evaluate(() => window.cameraProbe?.requests)).toBe(1);
  await page.locator('.design-language-nav').getByRole('link', { name: 'UA', exact: true }).click();
  await expect(page).toHaveURL(/locale=uk/);
  await page.evaluate(() => window.cameraProbe?.resolve?.());
  await expect.poll(() => page.evaluate(() => window.cameraProbe?.stops)).toBe(1);
  await expect(page.locator('.viewfinder').first().locator('video')).toHaveCount(0);
});

test('camera permission denial preserves a retry and shows a useful error', async ({ page }) => {
  await mockCamera(page, true);
  await page.goto('/styleguide');
  const camera = page.locator('.viewfinder').first();
  await camera.getByRole('button', { name: ru.camera, exact: true }).click();
  await expect(camera.getByRole('alert')).toHaveText(ru.cameraError);
  await expect(camera.getByRole('button', { name: ru.camera, exact: true })).toBeEnabled();
  await expect(camera.locator('video')).toHaveCount(0);
  expect(await page.evaluate(() => window.cameraProbe?.requests)).toBe(1);
  expect(await page.evaluate(() => window.cameraProbe?.stops)).toBe(0);
});

test('episode arrows move the snap track without overflowing the page', async ({ page }) => {
  await page.goto('/styleguide');
  const carousel = page.locator('.episode-carousel').first();
  const track = carousel.locator('.episode-carousel__track');
  const previous = carousel.getByRole('button', { name: ru.back, exact: true });
  const next = carousel.getByRole('button', { name: ru.next, exact: true });
  await expect(previous).toBeDisabled();
  const canScroll = await track.evaluate((node) => node.scrollWidth > node.clientWidth);
  if (canScroll) {
    await next.click();
    await expect.poll(() => track.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
    await expect(previous).toBeEnabled();
    await previous.click();
    await expect.poll(() => track.evaluate((node) => node.scrollLeft)).toBe(0);
  } else {
    await expect(next).toBeDisabled();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('episode arrows stop at the actual edge and update after resizing', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/styleguide');
  const carousel = page.locator('.episode-carousel').first();
  const track = carousel.locator('.episode-carousel__track');
  const previous = carousel.getByRole('button', { name: ru.back, exact: true });
  const next = carousel.getByRole('button', { name: ru.next, exact: true });
  await expect(next).toBeEnabled();
  await next.click();
  await expect(previous).toBeEnabled();
  await next.click();
  await expect(next).toBeDisabled();
  expect(
    await track.evaluate((node) => node.scrollWidth - node.clientWidth - node.scrollLeft),
  ).toBeLessThanOrEqual(1);
  await previous.click();
  await expect(next).toBeEnabled();

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(previous).toBeDisabled();
  await expect(next).toBeDisabled();
  expect(await track.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('FAQ types visual text without repeated screen-reader announcements or layout shifts', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/styleguide');
  const faq = page.locator('.chat-faq').first();
  await faq.getByRole('button', { name: ru.question2, exact: true }).click();
  const chat = faq.locator('.chat-window');
  const log = chat.getByRole('log');
  const outgoing = log.locator('.chat-outgoing');
  await expect(outgoing).toContainText(ru.question2);
  await expect(chat.getByText(ruContent.faqChat.typing)).toBeVisible();
  await expect(log.locator('.chat-typing i')).toHaveCount(3);
  const answer = log.locator('.chat-answer').first();
  await expect(log.locator('[data-chat-answer-accessible]')).toHaveText(ru.answer2);
  await expect(answer).toHaveAttribute('aria-hidden', 'true');
  const before = await chat.boundingBox();
  const visual = answer.locator('[data-chat-answer-visual]');
  await expect(visual).toBeVisible();
  expect(await visual.textContent()).not.toBe(ru.answer2);
  await expect(visual).toHaveText(ru.answer2);
  await expect(chat.getByText(ru.online)).toBeVisible();
  expect((await chat.boundingBox())?.height).toBe(before?.height);

  await faq.getByRole('button', { name: ru.question3, exact: true }).click();
  await expect(log.locator('.chat-typing')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(log.locator('[data-chat-answer-visual]')).toHaveText([ru.answer2, ru.answer3]);
  await expect(log.locator('.chat-typing')).toHaveCount(0);
  await chat.getByRole('button', { name: ruContent.faqChat.reset }).click();
  await expect(log.locator('.chat-turn')).toHaveCount(0);
  await expect(faq.getByRole('button', { name: ru.question1, exact: true })).toBeFocused();
});
