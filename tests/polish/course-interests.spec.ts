import { expect, test } from '@playwright/test';

import { interestStorageKey } from '../../src/modules/public-content/interests';

import type { Locator, Page } from '@playwright/test';

async function firstChoice(
  page: Page,
): Promise<{ checklist: Locator; checkbox: Locator; id: string; scope: string }> {
  const checklist = page.locator('.audience-checklist').first();
  const checkbox = checklist.getByRole('checkbox').first();
  await expect(checkbox).toBeVisible();
  const id = await checkbox.getAttribute('value');
  const scope = await checklist.getAttribute('data-interest-scope');
  expect(id).toBeTruthy();
  expect(scope).toBeTruthy();
  if (!id || !scope) throw new Error('Missing stable checklist identity');
  return { checklist, checkbox, id, scope };
}

test.beforeEach(async ({ page }) => {
  test.skip(!test.info().project.name.endsWith('390'), 'Phone checklist persistence');
  await page.addInitScript(() =>
    localStorage.setItem(
      'greywiese:presentation',
      JSON.stringify({ welcomed: true, firstPostDismissed: true }),
    ),
  );
});

test('course choices survive Russian/Ukrainian switching and ignore legacy global text', async ({
  page,
}) => {
  await page.goto('/ru/courses/demo-voice-room');
  const original = await firstChoice(page);
  const label = await original.checkbox.locator('..').innerText();
  await page.evaluate(
    (text) => localStorage.setItem('greywiese-interests', JSON.stringify([text.trim()])),
    label,
  );
  await page.reload();
  const ru = await firstChoice(page);
  await expect(ru.checkbox).not.toBeChecked();
  await ru.checkbox.locator('..').click();
  await expect(ru.checklist.getByRole('status')).toBeVisible();
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '[]'),
      interestStorageKey(ru.scope),
    ),
  ).toEqual([ru.id]);

  await page.goto('/uk/courses/demo-voice-room');
  const uk = await firstChoice(page);
  expect(uk.scope).toBe(ru.scope);
  expect(uk.id).toBe(ru.id);
  await expect(uk.checkbox).toBeChecked();
  await page.reload();
  await expect((await firstChoice(page)).checkbox).toBeChecked();
  await (await firstChoice(page)).checkbox.locator('..').click();
  await page.goto('/ru/courses/demo-voice-room');
  await expect((await firstChoice(page)).checkbox).not.toBeChecked();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('greywiese-interests') ?? '[]')),
  ).toEqual([label.trim()]);
});

test('a course selection stays separate from another course', async ({ page, request }) => {
  await page.goto('/ru/courses/demo-voice-room');
  const original = await firstChoice(page);
  await original.checkbox.locator('..').click();
  const sitemap = await request.get('/sitemap/ru.xml');
  expect(sitemap.ok()).toBe(true);
  const paths = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/gu)]
    .map((match) => new URL(match[1] ?? '').pathname)
    .filter(
      (path) => /^\/ru\/courses\/[^/]+$/u.test(path) && path !== '/ru/courses/demo-voice-room',
    );
  let other: Awaited<ReturnType<typeof firstChoice>> | undefined;
  for (const path of paths) {
    await page.goto(path);
    if (await page.locator('.audience-checklist input').count()) {
      other = await firstChoice(page);
      break;
    }
  }
  test.skip(!other, 'This dataset has no second course with an audience checklist');
  if (!other) return;
  expect(other.scope).not.toBe(original.scope);
  await expect(other.checkbox).not.toBeChecked();
  await other.checkbox.locator('..').click();
  await page.goto('/ru/courses/demo-voice-room');
  await expect((await firstChoice(page)).checkbox).toBeChecked();
});
