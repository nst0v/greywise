import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PresentationPanels } from '@/components/features/presentation/PresentationPanels';

import auth from '../../messages/ru/auth.json';
import presentation from '../../messages/ru/presentation.json';

const handlers = {
  onWelcomeClose: () => undefined,
  onTourMove: () => undefined,
  onFirstPostClose: () => undefined,
  onInstallClose: () => undefined,
};

function markup({ welcome = false, firstPost = false, signedIn = false } = {}) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={{ auth, presentation }}>
      <PresentationPanels
        locale="ru"
        signedIn={signedIn}
        welcome={welcome}
        step={null}
        firstPost={firstPost}
        install={null}
        {...handlers}
      />
    </NextIntlClientProvider>,
  );
}

describe('lightweight presentation panels', () => {
  it('keeps an accessible native sheet and all seven independently labeled interests', () => {
    const html = markup({ welcome: true });
    expect(html).toContain('<dialog');
    expect(html).toContain('aria-labelledby="presentation-title"');
    expect(html).toContain('aria-describedby="presentation-description"');
    expect(html).toContain(`id="presentation-title">${presentation.welcomeTitle}`);
    expect(html).toContain(presentation.welcomeIntro);
    expect(html.match(/role="checkbox"/gu)).toHaveLength(7);
    expect(html).toContain(`aria-label="${presentation.close}"`);
  });

  it('keeps first-post entry behind sign-in for guests and opens the composer for members', () => {
    expect(markup({ firstPost: true })).toContain('href="/ru/auth/login"');
    expect(markup({ firstPost: true, signedIn: true })).toContain('href="/ru/community?compose=1"');
  });
});
