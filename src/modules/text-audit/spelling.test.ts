import { describe, expect, it } from 'vitest';

import { spellingWords, validateDictionary } from './spelling';

describe('Hunspell input', () => {
  it('keeps Ukrainian apostrophes as one word and skips ICU variables, URLs and brands', () => {
    expect(
      spellingWords('Привіт, {name}. Зв’язок: https://example.com/технічне greywiese'),
    ).toEqual(['Привіт', "Зв'язок"]);
  });
  it('requires a separate justification for custom vocabulary', () => {
    expect(() => validateDictionary({ ru: [{ word: 'демо', reason: '' }], uk: [] })).toThrow(
      'justification',
    );
    expect(() =>
      validateDictionary({
        ru: [],
        uk: [{ word: 'демо', reason: 'Established portal demonstration label.' }],
      }),
    ).not.toThrow();
  });
});
