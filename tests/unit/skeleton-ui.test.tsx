import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  pathname: '/music',
  locale: 'ru' as const,
  signedIn: false,
  disabled: new Set<string>(),
}));
vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-site-pathname': `/${state.locale}${state.pathname}`,
      cookie: state.signedIn ? 'payload-token=' : '',
    }),
}));
vi.mock('@/modules/public-content/service', () => ({
  contentViewer: async () => ({ user: state.signedIn ? { id: 1 } : null }),
}));
vi.mock('@/modules/settings/runtime', async () => {
  const { resolveSitePolicy } = await import('@/modules/settings/policy');
  return {
    getSitePolicy: async () =>
      resolveSitePolicy({
        featureOverrides: [...state.disabled].map((feature) => ({ feature, enabled: false })),
      }),
  };
});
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
  state.disabled.clear();
  state.signedIn = false;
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

async function renderHeader() {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
      <Providers>{await SiteHeader()}</Providers>
    </NextIntlClientProvider>,
  );
}

describe('current-page navigation semantics', () => {
  it('marks the matching desktop header link and does not mark its siblings', async () => {
    const markup = await renderHeader();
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
    for (const pathname of ['/watch', '/questions', '/auth/login']) {
      state.pathname = pathname;
      expect(currentLinks(render())).toEqual([pathname]);
    }
    state.pathname = '/watch/za-kadrom';
    expect(currentLinks(render())).toEqual([]);
  });

  it.each(['/community', '/questions', '/fans', '/watch', '/shop', '/vip'])(
    'marks %s once per layout',
    async (path) => {
      state.pathname = path;
      const [desktop = '', mobile = ''] = (await renderHeader()).split('</header>');
      expect(currentLinks(desktop)).toEqual([path]);
      expect(currentLinks(mobile)).toEqual([path]);
    },
  );

  it.each([
    '/community/t/12-example',
    '/polls/42',
    '/questions/42',
    '/watch/za-kadrom',
    '/shop/p/example',
    '/fans/videos',
  ])('marks the section of %s without claiming it is the current page', async (path) => {
    state.pathname = path;
    const markup = await renderHeader();
    expect(currentLinks(markup)).toEqual([]);
    expect(markup.match(/aria-current="location"/gu)).toHaveLength(2);
    state.pathname = path.replace('/', '/other-');
    expect(await renderHeader()).not.toContain('aria-current=');
  });
});

describe('header visibility', () => {
  it.each([
    [[], 'questions', ru.navigation.questions],
    [['polls'], 'questions', ru.navigation.questions],
    [['questions'], 'polls', ru.navigation.polls],
    [['questions', 'polls'], null, null],
  ] as const)('respects disabled participation sections %j', async (disabled, section, label) => {
    for (const feature of disabled) state.disabled.add(feature);
    const [desktop, mobile] = (await renderHeader()).split('</header>');
    for (const layout of [desktop, mobile]) {
      const links = layout?.match(/href="\/(?:questions|polls)"/gu) ?? [];
      expect(links).toEqual(section ? [`href="/${section}"`] : []);
      if (label) expect(layout).toContain(label);
    }
    if (section !== 'questions') expect(mobile).not.toContain(ru.navigation.questions);
  });

  it('keeps account access separate from the public club and subscription', async () => {
    state.pathname = '/auth/login';
    const guest = await renderHeader();
    expect(currentLinks(guest)).toEqual(['/auth/login']);
    expect(guest).toContain(ru.navigation.login);
    expect(guest).not.toContain(ru.navigation.account);
    state.signedIn = true;
    state.pathname = '/account';
    const member = await renderHeader();
    expect(currentLinks(member)).toEqual(['/account']);
    expect(member).toContain(ru.navigation.account);
    expect(member).not.toContain(ru.navigation.login);
    for (const header of [guest, member]) {
      expect(header).toContain(`aria-description="${ru.navigation.fansHint}"`);
      expect(header).toContain(ru.navigation.vipHint);
    }
  });

  it('hides a disabled club while keeping the shop in the mobile menu', async () => {
    state.disabled.add('fans');
    const header = await renderHeader();
    expect(header).not.toContain('href="/fans"');
    expect(header).not.toContain(ru.navigation.fansHint);
    expect(header).not.toContain(ru.navigation.membersHint);
    const [tabs, sheet] = header.split('</header>')[1]?.split('<dialog') ?? [];
    expect(tabs).not.toContain('href="/shop"');
    expect(sheet).toContain('href="/shop"');
  });

  it('honors CMS flags for the main links, the forum search and dependent links', async () => {
    for (const feature of ['forum', 'polls', 'watch', 'shop', 'account', 'contests']) {
      state.disabled.add(feature);
    }
    const header = await renderHeader();
    for (const path of ['community', 'polls', 'watch', 'shop', 'account', 'vip']) {
      expect(header).not.toContain(`href="/${path}"`);
    }
    expect(header).not.toContain(ru.navigation.search);
    expect(header).not.toContain(ru.navigation.fansHint);
    expect(header).toContain(ru.navigation.membersHint);
    expect(header).toContain('href="/fans"');
  });
});
