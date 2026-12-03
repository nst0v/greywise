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
      messages: { ru, uk }[locale],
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

import { MobileMenu } from '@/components/features/MobileMenu';
import { WhatNext } from '@/components/features/WhatNext';
import { Providers } from '@/components/providers';
import { SiteHeader } from '@/components/ui/site-header';
import * as featureFlags from '@/config/features';

import ru from '../../messages/ru/common.json';
import uk from '../../messages/uk/common.json';

import type { Locale } from '@/i18n/config';
import type { ComponentProps } from 'react';

afterEach(() => vi.restoreAllMocks());

describe('always-present what-next strip', () => {
  it('offers the guest a profile entry and explains that registration is pending', async () => {
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'ru', current: 'music' }));
    expect(markup).toContain('data-what-next');
    expect(markup).toContain('href="/account"');
    expect(markup).toContain(ru.skeleton.join);
    expect(markup).toContain(ru.skeleton.joinHint);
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

  it('does not send the current account page back to itself or show its join hint', async () => {
    const markup = renderToStaticMarkup(await WhatNext({ locale: 'ru', current: 'account' }));
    expect(markup).toContain('href="/fans"');
    expect(markup).toContain(ru.routes.fans);
    expect(markup).not.toContain(ru.skeleton.joinHint);
  });
});

describe('current-page navigation semantics', () => {
  it('marks the matching desktop header link and does not mark its siblings', async () => {
    const markup = renderToStaticMarkup(
      <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
        <Providers>{await SiteHeader()}</Providers>
      </NextIntlClientProvider>,
    );
    expect(markup).toMatch(/<a aria-current="page" href="\/music">/u);
    expect(markup).not.toMatch(/<a aria-current="page" href="\/watch">/u);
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
    expect(markup.match(/aria-current="page"/gu)).toHaveLength(2);
    expect(markup).not.toMatch(/<a aria-current="page" href="\/watch">/u);
    expect(markup).not.toMatch(/<a aria-current="page" href="\/courses">/u);
  });
});
