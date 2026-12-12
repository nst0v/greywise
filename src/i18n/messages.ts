import ruCommon from '../../messages/ru/common.json';

import { localeConfig, locales } from './config';

import type { Locale } from './config';
import type access from '../../messages/ru/access.json';
import type admin from '../../messages/ru/admin-lite.json';
import type auth from '../../messages/ru/auth.json';
import type badges from '../../messages/ru/badges.json';
import type blog from '../../messages/ru/blog.json';
import type chat from '../../messages/ru/chat.json';
import type content from '../../messages/ru/content.json';
import type courses from '../../messages/ru/courses.json';
import type design from '../../messages/ru/design.json';
import type discussion from '../../messages/ru/discussion.json';
import type emails from '../../messages/ru/emails.json';
import type errors from '../../messages/ru/errors.json';
import type fanCam from '../../messages/ru/fanCam.json';
import type fans from '../../messages/ru/fans.json';
import type feed from '../../messages/ru/feed.json';
import type forum from '../../messages/ru/forum.json';
import type legal from '../../messages/ru/legal.json';
import type music from '../../messages/ru/music.json';
import type payments from '../../messages/ru/payments.json';
import type polls from '../../messages/ru/polls.json';
import type presentation from '../../messages/ru/presentation.json';
import type questions from '../../messages/ru/questions.json';
import type safety from '../../messages/ru/safety.json';
import type seo from '../../messages/ru/seo.json';
import type shop from '../../messages/ru/shop.json';
import type telegram from '../../messages/ru/telegram.json';
import type vip from '../../messages/ru/vip.json';
import type { createTranslator } from 'next-intl';

type NamespaceMessages = {
  polls: typeof polls;
  questions: typeof questions;
  chat: typeof chat;
  feed: typeof feed;
  presentation: typeof presentation;
  seo: typeof seo;
  telegram: typeof telegram;
  safety: typeof safety;
  badges: typeof badges;
  fans: typeof fans;
  fanCam: typeof fanCam;
  payments: typeof payments;
  content: typeof content;
  access: typeof access;
  discussion: typeof discussion;
  legal: typeof legal;
  design: typeof design;
  auth: typeof auth;
  music: typeof music;
  forum: typeof forum;
  shop: typeof shop;
  vip: typeof vip;
  blog: typeof blog;
  courses: typeof courses;
  'admin-lite': typeof admin;
  emails: typeof emails;
  errors: typeof errors;
};
export type Namespace = keyof NamespaceMessages;
export type Catalog = typeof ruCommon & NamespaceMessages;
export type NamespacedTranslator<N extends Namespace> = ReturnType<
  typeof createTranslator<Catalog, N>
>;

export const ownLanguageLabels = Object.fromEntries(
  locales.map((locale) => [
    locale,
    {
      label: localeConfig[locale].ariaLabel,
      name: localeConfig[locale].name,
      short: localeConfig[locale].short,
    },
  ]),
) as Record<Locale, { label: string; name: string; short: string }>;

export async function loadNamespace<N extends Namespace>(
  locale: Locale,
  namespace: N,
): Promise<NamespaceMessages[N]> {
  const imported: unknown = await import(`../../messages/${locale}/${namespace}.json`);
  return (imported as { default: NamespaceMessages[N] }).default;
}

export async function getCatalog(
  locale: Locale,
  namespaces: readonly Namespace[] = [],
): Promise<Catalog> {
  const imported: unknown = await import(`../../messages/${locale}/common.json`);
  const common = (imported as { default: typeof ruCommon }).default;
  const sections = await Promise.all(
    [...new Set<Namespace>(['safety', 'seo', ...namespaces])].map(async (namespace) => {
      const section = await loadNamespace(locale, namespace);
      return [namespace, namespace === 'content' ? { ...common.content, ...section } : section];
    }),
  );
  return { ...common, ...Object.fromEntries(sections) } as Catalog;
}

export function routeNamespaces(pathname: string): Namespace[] {
  if (pathname === '/styleguide' || pathname.endsWith('/styleguide')) return ['design', 'errors'];
  const segment = pathname.split('/')[2];
  const routeNamespace: Record<string, Namespace> = {
    questions: 'questions',
    polls: 'polls',
    auth: 'auth',
    pricing: 'payments',
    checkout: 'payments',
    billing: 'payments',
    music: 'music',
    forum: 'forum',
    fans: 'fans',
    community: 'forum',
    shop: 'shop',
    vip: 'payments',
    account: 'payments',
    blog: 'blog',
    journal: 'blog',
    courses: 'courses',
  };
  const namespace = segment ? routeNamespace[segment] : undefined;
  return namespace ? [namespace, 'content', 'access', 'errors'] : ['content', 'access', 'errors'];
}

export function getClientMessages(messages: Catalog) {
  return {
    site: messages.site,
    navigation: messages.navigation,
    localeSwitcher: messages.localeSwitcher,
    cookies: messages.cookies,
    error: messages.error,
    loading: messages.loading,
    player: messages.player,
    content: messages.content,
    errors: messages.errors,
    safety: messages.safety,
  };
}
