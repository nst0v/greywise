import { describe, expect, it } from 'vitest';

import { semanticPageStatus } from './access-contract';

const noindex = '<meta name="robots" content="noindex, nofollow"/>';
describe('streamed Next page guards', () => {
  it('accepts only the requested redirect target with robots noindex', () => {
    const body = `${noindex}<template data-dgst="NEXT_REDIRECT;replace;/ru/auth/login;307;"></template>`;
    expect(semanticPageStatus(200, body, { kind: 'redirect', target: '/ru/auth/login' })).toBe(307);
    expect(
      semanticPageStatus(200, body.replace(';replace;', ';push;'), {
        kind: 'redirect',
        target: '/ru/auth/login',
      }),
    ).toBe(307);
    expect(semanticPageStatus(200, body, { kind: 'redirect', target: '/admin/login' })).toBe(200);
    expect(
      semanticPageStatus(200, body.replace(noindex, ''), {
        kind: 'redirect',
        target: '/ru/auth/login',
      }),
    ).toBe(200);
    expect(semanticPageStatus(200, noindex, { kind: 'redirect', target: '/ru/auth/login' })).toBe(
      200,
    );
  });
  it('accepts a not-found boundary only with its exact marker and noindex', () => {
    const body = `${noindex}<template data-dgst="NEXT_HTTP_ERROR_FALLBACK;404"></template>`;
    expect(semanticPageStatus(200, body, { kind: 'missing' })).toBe(404);
    expect(semanticPageStatus(200, noindex, { kind: 'missing' })).toBe(200);
    expect(semanticPageStatus(200, body.replace(noindex, ''), { kind: 'missing' })).toBe(200);
  });
  it('never normalizes ordinary public pages, feature ceiling responses or API failures', () => {
    expect(semanticPageStatus(200, `${noindex}NEXT_HTTP_ERROR_FALLBACK;404`)).toBe(200);
    expect(semanticPageStatus(403, noindex, { kind: 'missing' })).toBe(403);
    expect(semanticPageStatus(404, '', { kind: 'missing' })).toBe(404);
  });
});
