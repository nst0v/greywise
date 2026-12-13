import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import ErrorPage from '@/app/[locale]/error';
import GlobalError from '@/app/global-error';
import GlobalNotFound from '@/app/global-not-found';

import ru from '../messages/ru/common.json';
import uk from '../messages/uk/common.json';

// Next generates these font classes at build time, outside the Vitest renderer.
vi.mock('@/config/fonts', () => ({ portalFonts: 'portal-fonts' }));

const reset = () => undefined;

const internalError = new Error('Sensitive internal failure details');

describe('safe standalone fallback rendering', () => {
  it('renders global errors without layout or translation providers', () => {
    const markup = renderToStaticMarkup(<GlobalError error={internalError} reset={reset} />);

    expect(markup).toContain('<html class="portal-fonts" lang="ru">');
    expect(markup).toContain(ru.error.title);
    expect(markup).toContain(ru.error.retry);
    expect(markup).not.toContain(internalError.message);
  });

  it('renders a global 404 without a locale layout', () => {
    const markup = renderToStaticMarkup(<GlobalNotFound />);

    expect(markup).toContain('<html class="portal-fonts" lang="ru">');
    expect(markup).toContain(ru.notFound.title);
    expect(markup).toContain('href="/ru"');
  });

  for (const locale of ['ru', 'uk'] as const) {
    const messages = { ru, uk }[locale];
    it(`renders the ${locale} error boundary and hides internal error details`, () => {
      const error = Object.assign(internalError, { digest: 'request-reference' });
      const markup = renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
          <ErrorPage error={error} reset={reset} />
        </NextIntlClientProvider>,
      );

      expect(markup).toContain(messages.error.title);
      expect(markup).toContain(messages.error.retry);
      expect(markup).toContain('request-reference');
      expect(markup).not.toContain(internalError.message);
    });
  }
});
