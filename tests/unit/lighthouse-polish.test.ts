import { describe, expect, it } from 'vitest';

import { polishAuditPaths } from '../../scripts/hardening/lighthouse-polish.mjs';

const types = ['home', 'post', 'course', 'thread', 'music', 'pricing', 'shop', 'product'];
const matrix = (['ru', 'uk'] as const).flatMap((locale) =>
  types.map((type) => ({ locale, type, pathname: `/${locale}/${type}` })),
);

describe('measured Lighthouse matrix', () => {
  it('requires all eight actual page types in each locale', () => {
    expect(polishAuditPaths(matrix)).toHaveLength(16);
    expect(() => polishAuditPaths(matrix.slice(1))).toThrow();
    expect(() => polishAuditPaths([...matrix.slice(1), matrix[1]])).toThrow();
  });
  it.each([
    'https://outside.invalid/ru',
    '//outside.invalid/ru',
    '/ru/../admin',
    '/ru/account',
    '/ru/shop?secret=1',
  ])('rejects external, private or inexact pages: %s', (pathname) => {
    expect(() => polishAuditPaths([{ ...matrix[0], pathname }, ...matrix.slice(1)])).toThrow();
  });
});
