import { describe, expect, it } from 'vitest';

import { initialScripts } from '../../scripts/hardening/js-budget.mjs';
import { renderedPage } from '../../scripts/hardening/page-response.mjs';

describe('initial JavaScript budget', () => {
  it('counts shared ancestors and fallback chunks once, excluding styles and sibling routes', () => {
    expect(
      initialScripts(
        {
          '/global-error': ['fatal.js'],
          '/layout': ['root.js', 'global.css'],
          '/[locale]/layout': ['locale.js', 'root.js'],
          '/[locale]/error': ['recover.js'],
          '/[locale]/(site)/layout': ['shell.js'],
          '/[locale]/(site)/loading': ['spinner.js'],
          '/[locale]/(site)/template': ['navigation.js'],
          '/[locale]/(site)/other/page': ['other.js'],
          '/[locale]/(site)/news/page': ['news.js', 'root.js'],
        },
        '/[locale]/(site)/news/page',
      ),
    ).toEqual([
      'fatal.js',
      'news.js',
      'root.js',
      'locale.js',
      'recover.js',
      'shell.js',
      'navigation.js',
      'spinner.js',
    ]);
  });
});

describe('load-test successful page boundary', () => {
  const body = '<main id="main-content">Published test content</main>';
  it('accepts a complete successful page', () => {
    expect(renderedPage({ status: 200, body })).toBe(true);
  });
  it.each([
    { status: 404, body },
    { status: 307, body },
    { status: 503, body },
    { status: 200, body: undefined },
    { status: 200, body: '<html>empty</html>' },
    { status: 200, body: `${body}NEXT_HTTP_ERROR_FALLBACK;404` },
    { status: 200, body: `${body}NEXT_REDIRECT;replace;/ru/auth/login;307;` },
    { status: 200, body: `${body}<html id="__next_error__">` },
  ])('rejects failures including streamed HTTP 200 errors (%j)', (response) => {
    expect(renderedPage(response)).toBe(false);
  });
});
