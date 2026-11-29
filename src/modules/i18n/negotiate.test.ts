import { describe, expect, it } from 'vitest';

import { negotiateLocale } from './negotiate';

describe('locale negotiation', () => {
  it('prioritizes the authenticated stored preference', () => {
    expect(negotiateLocale({ userLocale: 'ru', cookieLocale: 'uk', acceptLanguage: 'uk' })).toBe(
      'ru',
    );
  });
  it('prioritizes a valid explicit cookie over browser languages', () => {
    expect(negotiateLocale({ cookieLocale: 'ru', acceptLanguage: 'uk-UA,ru;q=0.9' })).toBe('ru');
  });
  it.each(['uk', 'uk-UA', 'ru,en;q=0.9,uk;q=0.1', 'en, UK-ua ;q=0.8'])(
    'recognizes %s',
    (acceptLanguage) => {
      expect(negotiateLocale({ userLocale: 'fr', cookieLocale: 'de', acceptLanguage })).toBe('uk');
    },
  );
  it.each(['', 'en', 'ru', 'uk;q=0', 'ukulele', 'en-UK'])(
    'defaults to ru for %s',
    (acceptLanguage) => {
      expect(negotiateLocale({ acceptLanguage })).toBe('ru');
    },
  );
});
