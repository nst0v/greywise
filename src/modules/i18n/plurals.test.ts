import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { locales } from '../../i18n/config';
import { getCatalog } from '../../i18n/messages';

const cases = [
  [1, 'one'],
  [2, 'few'],
  [5, 'many'],
  [11, 'many'],
  [21, 'one'],
  [22, 'few'],
  [25, 'many'],
  [101, 'one'],
  [1.5, 'other'],
] as const;

describe.each(locales)('%s Slavic plurals', (locale) => {
  it.each(cases)('formats %s using %s', async (count, category) => {
    const rules = new Intl.PluralRules(locale);
    expect(rules.select(count)).toBe(category);
    const messages = await getCatalog(locale, ['design']);
    const t = createTranslator({ locale, messages, namespace: 'design' });
    const word =
      locale === 'ru'
        ? { one: 'встреча', few: 'встречи', many: 'встреч', other: 'встречи' }[category]
        : { one: 'зустріч', few: 'зустрічі', many: 'зустрічей', other: 'зустрічі' }[category];
    expect(t('count', { count })).toBe(`${new Intl.NumberFormat(locale).format(count)} ${word}`);
  });
});
