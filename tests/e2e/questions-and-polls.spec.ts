import { expect, test } from '@playwright/test';

import ruPolls from '../../messages/ru/polls.json' with { type: 'json' };
import ru from '../../messages/ru/questions.json' with { type: 'json' };
import ukPolls from '../../messages/uk/polls.json' with { type: 'json' };
import uk from '../../messages/uk/questions.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

for (const [locale, questions, polls] of [
  ['ru', ru, ruPolls],
  ['uk', uk, ukPolls],
] as const) {
  test(`${locale} presents questions and voting together with one entry point`, async ({
    page,
    isMobile,
  }) => {
    await page.emulateMedia({
      reducedMotion: 'reduce',
      colorScheme: locale === 'ru' ? 'light' : 'dark',
    });
    await page.goto(`/${locale}/questions`);
    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(questions.title);
    const ballot = main.getByRole('region', { name: polls.title, exact: true });
    const feed = main.getByRole('region', { name: questions.all, exact: true });
    const ask = main.getByRole('link', { name: questions.signIn });
    const jump = main.getByRole('link', { name: questions.jump });
    await expect(ask).toHaveAttribute(
      'href',
      `/${locale}/auth/login?returnTo=${encodeURIComponent('/' + locale + '/questions#ask')}`,
    );
    await expect(ballot).toBeVisible();
    await expect(ballot.getByRole('radio')).toHaveCount(0);
    await expect(ballot.getByRole('link', { name: polls.new })).toHaveCount(0);
    await expect(feed.getByRole('link', { name: questions.mine, exact: true })).toHaveCount(0);
    await expect(feed.getByRole('link', { name: questions.saved, exact: true })).toHaveCount(0);
    await expect(page.locator('.footer-navigation a[href$="/questions"]')).toHaveCount(1);
    await expect(page.locator('a[href$="/polls"]')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const panelBox = await ballot.boundingBox();
    const askBox = await ask.boundingBox();
    const feedBox = await feed.boundingBox();
    if (!panelBox || !askBox || !feedBox) throw new Error('Missing community section');
    if (isMobile) {
      expect(panelBox.y).toBeGreaterThanOrEqual(askBox.y + askBox.height);
      expect(feedBox.y).toBeGreaterThanOrEqual(panelBox.y + panelBox.height);
      await jump.tap();
      await expect(feed.getByRole('navigation')).toBeInViewport({ ratio: 1 });
    } else {
      await expect(jump).toBeHidden();
      expect(panelBox.x).toBeGreaterThanOrEqual(feedBox.x + feedBox.width);
      expect(panelBox.y).toBeLessThan(askBox.y);
    }
    const answered = feed.getByRole('link', { name: questions.answered, exact: true });
    await answered.click();
    await expect(answered).toHaveAttribute('aria-current', 'page');
    await expect(ballot).toBeVisible();
    await expectAccessible(page);
  });

  test(`${locale} restores old poll links and keeps pagination independent of question filters`, async ({
    page,
  }) => {
    await page.addInitScript(
      (key) => sessionStorage.setItem(key, '1100'),
      `questions:${locale}:popular:null`,
    );
    const target = `/${locale}/questions`;
    await page.goto(`/${locale}/polls?page=2`);
    await expect(page).toHaveURL(target + '?page=2#polls');
    const main = page.getByRole('main');
    await expect(main.locator('#poll-title')).toBeInViewport();
    const latest = main.getByRole('link', { name: questions.new, exact: true });
    await expect(latest).toHaveAttribute('href', target + '?tab=new&page=2');
    await latest.click();
    await expect(latest).toHaveAttribute('aria-current', 'page');
    const archive = main.locator('#poll-archive');
    if (await archive.count()) {
      await expect(archive).toHaveAttribute('open', '');
      const active = main.locator('#polls > div article h3 a');
      const current = await active.getAttribute('href');
      await expect(active).toHaveCount(1);
      expect(await archive.getByRole('article').count()).toBeLessThanOrEqual(2);
      const previous = archive.getByRole('link', { name: polls.prev });
      if (await previous.count()) {
        const first = target + '?tab=new&page=1#poll-archive';
        await expect(previous).toHaveAttribute('href', first);
        await previous.click();
        await expect(page).toHaveURL(first);
        await expect(archive.locator('summary')).toBeInViewport();
        await expect(archive.getByRole('article')).toHaveCount(2);
        await archive.getByRole('link', { name: polls.next }).click();
        await expect(page).toHaveURL(target + '?tab=new&page=2#poll-archive');
        await expect(latest).toHaveAttribute('aria-current', 'page');
        await expect(archive).toHaveAttribute('open', '');
        await expect(active).toHaveAttribute('href', current ?? '');
      } else {
        await expect(archive.getByRole('navigation')).toHaveCount(0);
      }
    }
    await page.goto(`/${locale}/polls?page=-1`);
    await expect(page).toHaveURL(target + '#polls');
    await expect(main.locator('#poll-title')).toBeInViewport();
    await page.goto(target + '#ask');
    await expect(main.locator('#ask')).toBeInViewport();
  });
}
