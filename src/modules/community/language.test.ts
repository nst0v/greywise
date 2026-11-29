import { describe, expect, it } from 'vitest';

import { contentLanguageFilter, languageFilterSchema, prepareUserContent } from './language';

describe('user content language', () => {
  it('preserves user wording and stores optional language without translating', () => {
    const text = '  Пісня / песня: my own words  ';
    expect(prepareUserContent({ text, language: 'other' })).toMatchObject({
      success: true,
      data: { text, language: 'other' },
    });
    expect(prepareUserContent({ text }).success).toBe(true);
    expect(prepareUserContent({ text, language: 'en' }).success).toBe(false);
    expect(prepareUserContent({ text: '' }).success).toBe(false);
  });

  it('does not filter by default, and explicitly filters only the reader’s language', () => {
    expect(languageFilterSchema.parse({})).toEqual({ onlyMyLanguage: false });
    expect(contentLanguageFilter('uk')).toEqual({});
    expect(contentLanguageFilter('uk', true)).toEqual({ language: { equals: 'uk' } });
  });
});
