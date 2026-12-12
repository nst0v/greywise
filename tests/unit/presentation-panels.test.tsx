import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PresentationPanels } from '@/components/features/presentation/PresentationPanels';

import auth from '../../messages/ru/auth.json';
import presentation from '../../messages/ru/presentation.json';

const handlers = {
  onWelcomeClose: () => undefined,
  onTourMove: () => undefined,
  onInstallClose: () => undefined,
};

function markup({ welcome = false } = {}) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={{ auth, presentation }}>
      <PresentationPanels locale="ru" welcome={welcome} step={null} install={null} {...handlers} />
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
});
