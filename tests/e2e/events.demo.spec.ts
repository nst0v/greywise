import { expect, test } from '@playwright/test';

import { findFanCity } from '@/modules/fan-creations/cities';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';
import { expectAlignedCards } from '../helpers/card-layout';

for (const locale of ['ru', 'uk'] as const) {
  const copy = locale === 'ru' ? ru : uk;
  const path = '/' + locale + '/events';
  test(`event cityscapes, calendar navigation and attendance in ${locale}`, async ({
    page,
    request,
  }) => {
    await page.goto(path);
    const main = page.locator('main[data-events]');
    const posters = main.locator('.event-poster');
    const cities = ['kyiv', 'warsaw', 'prague', 'berlin'];
    await expect(posters).toHaveCount(cities.length);
    for (const [index, city] of cities.entries()) {
      const poster = posters.nth(index);
      await expect(poster.getByRole('heading')).toHaveText(findFanCity(city)?.[locale] ?? '');
      await expect(poster.locator('time')).toHaveAttribute('datetime', /T/u);
      const photo = poster.locator('img');
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveAttribute('src', new RegExp(city + '\\.webp', 'u'));
      await expect
        .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
    await expectAlignedCards(main.locator('.event-grid > article'), 1, '.event-poster');
    await page.setViewportSize({ width: 1280, height: 900 });
    await expectAlignedCards(main.locator('.event-grid > article'), 2, '.event-poster');
    await page.setViewportSize({ width: 390, height: 844 });
    await main.getByRole('link', { name: copy.calendar, exact: true }).click();
    const month = main.locator('.content-month');
    const marked = month.locator('a[aria-current="date"]');
    await expect(marked).toBeVisible();
    await expectAccessible(page);
    const first = await marked.getAttribute('href');
    await month.getByRole('link', { name: copy.nextMonth }).click();
    await expect(marked).not.toHaveAttribute('href', first ?? '');
    await month.locator('.event-days a').last().click();
    await expect(month.locator('.event-days a').last()).toHaveAttribute('aria-current', 'date');
    const selected = page.url();
    await posters.first().click();
    await expect(main.locator('h1')).toBeVisible();
    await expect(main.locator('.event-scenery img')).toBeVisible();
    await expect(main.getByRole('link', { name: copy.google })).toHaveAttribute(
      'href',
      /^https:\/\/calendar\.google\.com\//u,
    );
    const ics = await main.getByRole('link', { name: copy.ics }).getAttribute('href');
    const file = await request.get(ics ?? '');
    expect(file.ok()).toBe(true);
    expect(await file.text()).toContain('BEGIN:VCALENDAR');
    await expectAccessible(page);
    await main.getByRole('link', { name: copy.sections.events, exact: true }).click();
    await expect(page).toHaveURL(selected);
    await posters.first().click();
    await main.getByRole('button', { name: copy.going }).click();
    await expect(page).toHaveURL(new RegExp('/' + locale + '/auth/login\\?returnTo=', 'u'));
  });
  test(`event filters, archive and empty city in ${locale}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(path + '?view=calendar');
    const main = page.locator('main[data-events]');
    await main
      .getByRole('combobox', { name: copy.city })
      .selectOption({ label: findFanCity('berlin')?.[locale] });
    await expect(page).toHaveURL(/city=berlin&view=calendar/u);
    await main.getByRole('link', { name: copy.past, exact: true }).click();
    await expect(main).toContainText(copy.noCityEvents);
    await main.getByRole('link', { name: copy.allCities, exact: true }).click();
    await expect(main.locator('.content-month')).toBeVisible();
    await expect(page).toHaveURL(/tab=past&view=calendar/u);
    await main.getByRole('link', { name: copy.list, exact: true }).click();
    await expect(main.locator('.event-poster')).toHaveCount(3);
    await main.locator('.event-poster').first().click();
    await expect(main).toContainText(copy.completedEvent);
    await expect(main.getByRole('button', { name: copy.going })).toHaveCount(0);
    await expect(main.getByRole('link', { name: copy.tickets })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });
}
