import { expect, test } from '@playwright/test';

for (const locale of ['ru', 'uk']) {
  test('demo fans keep their handles and Russian posts / ' + locale, async ({ page }) => {
    await page.goto('/' + locale);
    test.skip(!(await page.locator('[data-demo-site]').count()), 'Demo content only');
    const main = page.getByRole('main');
    const picks = main.locator('figure');
    await expect(picks.filter({ hasText: 'Тихо у окна' })).toContainText('@filmbyivy');
    await expect(picks.filter({ hasText: 'Круг в тетради' })).toContainText('@luna.sketch');
    await page.goto('/' + locale + '/questions');
    const title = locale === 'ru' ? 'Вопросы' : 'Запитання';
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('.footer-navigation a[href$="/questions"]')).toHaveText(title);
    for (const [nickname, body] of [
      ['rainonfilm', 'Покажешь, что обычно остаётся за кадром?'],
      ['sunday.elli', 'Какой день из старых влогов хочется прожить ещё раз?'],
    ] as const) {
      const question = main.locator('article').filter({ hasText: body });
      await expect(question).toContainText('@' + nickname);
      await expect(question.locator('h2')).toHaveAttribute('lang', 'ru');
    }
    await page.goto('/' + locale + '/fans/luna.sketch');
    await expect(main).toContainText('luna.sketch');
    await expect(main).toContainText('Собираю звуки города');
  });
}
