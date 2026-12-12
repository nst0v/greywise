import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ pathname: '/music', locale: 'ru' as const }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-site-pathname': `/${state.locale}${state.pathname}` }),
}));
vi.mock('next-intl/server', () => ({
  getLocale: async () => state.locale,
  getTranslations: async (
    input: keyof typeof ru | { locale?: Locale; namespace?: keyof typeof ru } = {},
  ) => {
    const options = typeof input === 'string' ? { namespace: input } : input;
    const locale = options.locale ?? 'ru';
    return createTranslator({
      locale,
      messages: { ...{ ru, uk }[locale], safety: { ru: ruSafety, uk: ukSafety }[locale] },
      namespace: options.namespace,
      timeZone: 'UTC',
    });
  },
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  usePathname: () => state.pathname,
}));
vi.mock('@/components/features/LocaleSwitcher', () => ({ LocaleSwitcher: () => null }));
vi.mock('@/components/features/MiniPlayer', () => ({ MiniPlayerButton: () => null }));
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/modules/settings/service', () => ({ getSiteSettings: async () => ({}) }));

import { Breadcrumbs } from '@/components/features/Breadcrumbs';
import { MobileMenu } from '@/components/features/MobileMenu';
import { WhatNext } from '@/components/features/WhatNext';
import { Providers } from '@/components/providers';
import { SiteHeader } from '@/components/ui/site-header';
import * as featureFlags from '@/config/features';
import { routePath } from '@/config/routes';

import ru from '../../messages/ru/common.json';
import ruSafety from '../../messages/ru/safety.json';
import uk from '../../messages/uk/common.json';
import ukSafety from '../../messages/uk/safety.json';

import type { Locale } from '@/i18n/config';
import type { ComponentProps } from 'react';

afterEach(() => {
  state.pathname = '/music';
  vi.restoreAllMocks();
});

it.each(['ru', 'uk'] as const)(
  'renders the localized track skeleton and its ancestors in %s',
  async (locale) => {
    const copy = { ru, uk }[locale];
    const html = renderToStaticMarkup(await Breadcrumbs({ locale, route: 'track' }));
    expect(html).toContain(`aria-label="${copy.skeleton.breadcrumbs}"`);
    for (const id of ['home', 'music', 'album'] as const) {
      expect(html).toContain(`href="${routePath(id, locale)}">${copy.routes[id]}</a>`);
    }
    expect(html).toContain(`aria-current="page">${copy.routes.track}</span>`);
  },
);

describe('always-present what-next strip', () => {
  it('brings readers from the music archive to the blog', async () => {
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'ru', current: 'music' }));
    expect(markup).toContain('data-what-next');
    expect(markup).toContain('href="/journal"');
    expect(markup).toContain(ru.routes.journal);
    expect(markup).not.toContain(ru.skeleton.joinHint);
  });

  it('offers the account only when the reading and community sections are unavailable', async () => {
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature === 'account');
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'ru', current: 'home' }));
    expect(markup).toContain('href="/account"');
    expect(markup).toContain(ru.skeleton.join);
    expect(markup).toContain(ru.skeleton.joinHint);
    const account = renderToStaticMarkup(await WhatNext({ locale: 'ru', current: 'account' }));
    expect(account).toContain('href="/about"');
    expect(account).not.toContain(ru.skeleton.joinHint);
  });

  it('keeps a translated destination when account and other product sections are disabled', async () => {
    vi.spyOn(featureFlags, 'isEnabled').mockReturnValue(false);
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'uk', current: 'home' }));
    expect(markup).toContain('data-what-next');
    expect(markup).toContain('href="/about"');
    expect(markup).toContain(uk.routes.about);
    expect(markup).not.toContain(uk.skeleton.join);
    expect(markup).not.toContain(uk.skeleton.joinHint);
  });

  it('offers questions instead of sending a blog reader back to the same section', async () => {
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'uk', current: 'journal' }));
    expect(markup).toContain('href="/questions"');
    expect(markup).toContain(uk.routes.questions);
    expect(markup).not.toContain('href="/journal"');
  });
});

function currentLinks(markup: string) {
  return [...markup.matchAll(/<a\s[^>]*aria-current="page"[^>]*>/gu)].map(
    ([anchor]) => anchor.match(/href="([^"]+)"/u)?.[1],
  );
}

describe('current-page navigation semantics', () => {
  it('marks the matching desktop header link and does not mark its siblings', async () => {
    const markup = renderToStaticMarkup(
      <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
        <Providers>{await SiteHeader()}</Providers>
      </NextIntlClientProvider>,
    );
    const desktop = markup.split('class="desktop-navigation"')[1]?.split('</nav>')[0] ?? '';
    expect(currentLinks(desktop)).toEqual(['/music']);
  });

  it('follows the current path even when reusing the initial server header', async () => {
    state.pathname = '/';
    const header = await SiteHeader({ locale: 'ru', preview: true });
    const render = () =>
      renderToStaticMarkup(
        <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
          <Providers>{header}</Providers>
        </NextIntlClientProvider>,
      ).split('</header>')[0] ?? '';
    expect(currentLinks(render())).toEqual(['/', '/']);
    for (const pathname of ['/watch', '/questions', '/account']) {
      state.pathname = pathname;
      expect(currentLinks(render())).toEqual([pathname]);
    }
    state.pathname = '/watch/za-kadrom';
    expect(currentLinks(render())).toEqual([]);
  });

  it('marks only exact mobile tab and sheet matches', () => {
    const tabs = [
      { href: '/music', label: ru.navigation.music },
      { href: '/watch', label: ru.navigation.watch },
    ];
    const items = [
      { href: '/music', label: ru.navigation.music },
      { href: '/courses', label: ru.navigation.courses },
    ];
    const markup = renderToStaticMarkup(
      <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
        <MobileMenu tabs={tabs} items={items} />
      </NextIntlClientProvider>,
    );
    expect(currentLinks(markup)).toEqual(['/music', '/music']);
  });
});
