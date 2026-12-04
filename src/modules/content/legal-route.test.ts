import { describe, expect, it } from 'vitest';

import { resolveLegalRoute } from './legal-route';

describe('shared legal route', () => {
  it.each([
    ['privacy', 'personal-data-consent'],
    ['terms', 'terms'],
    ['cookies', 'cookies'],
    ['copyright', 'copyright'],
    ['age', 'age-policy'],
  ])('preserves the /legal/%s document mapping in both locales', (slug, key) => {
    for (const locale of ['ru', 'uk'])
      expect(resolveLegalRoute({ locale, document: slug })).toEqual({ locale, document: key });
  });
  it.each(['unknown', 'rules', '__proto__', 'constructor', '../rules', 'privacy/extra'])(
    'returns 404 for an unknown document %s',
    (document) => {
      expect(() => resolveLegalRoute({ locale: 'ru', document })).toThrow(
        'NEXT_HTTP_ERROR_FALLBACK;404',
      );
    },
  );
  it('returns 404 for an unsupported locale before data access', () => {
    expect(() => resolveLegalRoute({ locale: 'en', document: 'privacy' })).toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404',
    );
  });
});
