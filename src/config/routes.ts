import { isEnabled, type Feature } from './features';

import type { Locale } from '@/i18n/config';

type RouteDefinition = {
  pattern: string;
  sample?: Record<Locale, string>;
  parent?: string;
  feature?: Feature;
  kind: 'list' | 'detail' | 'utility';
  schema?: 'CollectionPage' | 'WebPage' | 'AboutPage' | 'ProfilePage';
  indexable?: boolean;
};

// Dynamic slots have explicit, empty preview URLs, never invented published records.
export const routes = {
  home: { pattern: '/', kind: 'list' },
  questions: { pattern: '/questions', feature: 'questions', kind: 'list' },
  polls: { pattern: '/polls', feature: 'polls', kind: 'list' },
  music: { pattern: '/music', feature: 'music', kind: 'list' },
  album: {
    pattern: '/music/[album]',
    sample: { ru: '/music/skoro', uk: '/music/nezabarom' },
    parent: 'music',
    feature: 'music',
    kind: 'detail',
  },
  track: {
    pattern: '/music/[album]/[track]',
    sample: { ru: '/music/skoro/pesnya', uk: '/music/nezabarom/pisnia' },
    parent: 'album',
    feature: 'music',
    kind: 'detail',
  },
  watch: { pattern: '/watch', feature: 'watch', kind: 'list' },
  video: {
    pattern: '/watch/[slug]',
    sample: { ru: '/watch/za-kadrom', uk: '/watch/za-kadrom' },
    parent: 'watch',
    feature: 'watch',
    kind: 'detail',
  },
  fans: { pattern: '/fans', feature: 'fans', kind: 'list' },
  fanVideos: { pattern: '/fans/videos', parent: 'fans', feature: 'fanUploads', kind: 'list' },
  fanVideo: {
    pattern: '/fans/videos/[id]',
    sample: { ru: '/fans/videos/preview', uk: '/fans/videos/preview' },
    parent: 'fanVideos',
    feature: 'fanUploads',
    kind: 'detail',
  },
  fanCam: { pattern: '/fans/cam', parent: 'fans', feature: 'fanUploads', kind: 'utility' },
  gallery: { pattern: '/fans/gallery', parent: 'fans', feature: 'fanUploads', kind: 'list' },
  contests: { pattern: '/fans/contests', parent: 'fans', feature: 'contests', kind: 'list' },
  contest: {
    pattern: '/fans/contests/[slug]',
    sample: { ru: '/fans/contests/tvoya-pesnya', uk: '/fans/contests/tvoia-pisnia' },
    parent: 'contests',
    feature: 'contests',
    kind: 'detail',
  },
  leaderboard: { pattern: '/fans/leaderboard', parent: 'fans', kind: 'list' },
  cityMap: { pattern: '/fans/map', parent: 'fans', kind: 'list' },
  badges: { pattern: '/fans/badges', parent: 'fans', kind: 'list' },
  fanOfMonth: { pattern: '/fans/of-the-month', parent: 'fans', kind: 'detail' },
  fanProfile: {
    indexable: false,
    pattern: '/fans/[nickname]',
    sample: { ru: '/fans/preview-fan', uk: '/fans/preview-fan' },
    parent: 'fans',
    kind: 'detail',
    schema: 'ProfilePage',
  },
  community: { pattern: '/community', feature: 'forum', kind: 'list' },
  communityCategory: {
    pattern: '/community/[category]',
    sample: { ru: '/community/muzyka', uk: '/community/muzyka' },
    parent: 'community',
    feature: 'forum',
    kind: 'list',
  },
  thread: {
    pattern: '/community/t/[id]-[slug]',
    sample: { ru: '/community/t/preview-razgovor', uk: '/community/t/preview-rozmova' },
    parent: 'communityCategory',
    feature: 'forum',
    kind: 'detail',
  },
  journal: { pattern: '/journal', feature: 'blog', kind: 'list' },
  post: {
    pattern: '/journal/[slug]',
    sample: { ru: '/journal/zametka', uk: '/journal/notatka' },
    parent: 'journal',
    feature: 'blog',
    kind: 'detail',
  },
  journalCategory: {
    pattern: '/journal/category/[slug]',
    sample: { ru: '/journal/category/istorii', uk: '/journal/category/istorii' },
    parent: 'journal',
    feature: 'blog',
    kind: 'list',
  },
  journalTag: {
    pattern: '/journal/tag/[slug]',
    sample: { ru: '/journal/tag/pesni', uk: '/journal/tag/pisni' },
    parent: 'journal',
    feature: 'blog',
    kind: 'list',
  },
  courses: { pattern: '/courses', feature: 'courses', kind: 'list' },
  course: {
    pattern: '/courses/[slug]',
    sample: { ru: '/courses/serial', uk: '/courses/serial' },
    parent: 'courses',
    feature: 'courses',
    kind: 'detail',
  },
  lesson: {
    pattern: '/learn/[course]/[episode]',
    sample: { ru: '/learn/serial/preview', uk: '/learn/serial/preview' },
    parent: 'course',
    feature: 'courses',
    kind: 'utility',
  },
  events: { pattern: '/events', feature: 'events', kind: 'list' },
  event: {
    pattern: '/events/[slug]',
    sample: { ru: '/events/vstrecha', uk: '/events/zustrich' },
    parent: 'events',
    feature: 'events',
    kind: 'detail',
  },
  shop: { pattern: '/shop', feature: 'shop', kind: 'list' },
  shopCategory: {
    pattern: '/shop/[category]',
    sample: { ru: '/shop/veshchi', uk: '/shop/rechi' },
    parent: 'shop',
    feature: 'shop',
    kind: 'list',
  },
  product: {
    pattern: '/shop/p/[slug]',
    sample: { ru: '/shop/p/preview', uk: '/shop/p/preview' },
    parent: 'shopCategory',
    feature: 'shop',
    kind: 'detail',
  },
  cart: { pattern: '/shop/cart', parent: 'shop', feature: 'shopCheckout', kind: 'utility' },
  checkout: { pattern: '/shop/checkout', parent: 'cart', feature: 'shopCheckout', kind: 'utility' },
  orders: { pattern: '/shop/orders', parent: 'account', feature: 'shopCheckout', kind: 'list' },
  order: {
    pattern: '/shop/orders/[id]',
    sample: { ru: '/shop/orders/preview', uk: '/shop/orders/preview' },
    parent: 'orders',
    feature: 'shopCheckout',
    kind: 'utility',
  },
  vip: { pattern: '/vip', feature: 'vip', kind: 'list' },
  account: { pattern: '/account', feature: 'account', kind: 'utility', indexable: false },
  about: { pattern: '/about', kind: 'detail', schema: 'AboutPage' },
  press: { pattern: '/press', feature: 'adsPage', kind: 'utility' },
  faq: { pattern: '/faq', kind: 'detail' },
  rules: { pattern: '/rules', kind: 'detail' },
  privacy: { pattern: '/legal/privacy', kind: 'detail' },
  terms: { pattern: '/legal/terms', kind: 'detail' },
  cookies: { pattern: '/legal/cookies', kind: 'detail' },
  copyright: { pattern: '/legal/copyright', kind: 'detail' },
  search: { pattern: '/search', kind: 'utility', feature: 'forum' },
} as const satisfies Record<string, RouteDefinition>;

export type RouteId = keyof typeof routes;
export const routeIds = Object.keys(routes) as RouteId[];
const definitions: Record<RouteId, RouteDefinition> = routes;

const moreLinks = [
  'journal',
  'watch',
  'music',
  'events',
  'courses',
  'vip',
  'about',
  'press',
  'faq',
  'rules',
] as const;

type Participation = { questions: boolean; polls: boolean };

export function participationLink({ questions, polls }: Participation) {
  if (questions)
    return { id: 'questions', label: polls ? 'questionsAndPolls' : 'questions' } as const;
  return polls ? ({ id: 'polls', label: 'polls' } as const) : undefined;
}

export function navigationFor(features: Participation) {
  const link = participationLink(features);
  const participation = link ? [link.id] : [];
  const communityLinks = ['home', 'community', ...participation] as const;
  return {
    desktop: [...communityLinks, 'shop', 'fans'],
    more: moreLinks,
    mobile: [...communityLinks, 'fans'],
    sheet: ['shop', ...moreLinks],
    club: ['journal', ...participation, 'community'],
    footer: ['about', 'press', 'faq', 'rules', 'privacy', 'terms', 'cookies', 'copyright'],
  } as const satisfies Record<string, readonly RouteId[]>;
}

export const navigationGroups = navigationFor({
  questions: isEnabled('questions'),
  polls: isEnabled('polls'),
});

export function routePath(id: RouteId, locale: Locale): string {
  const route = definitions[id];
  return route.sample?.[locale] ?? route.pattern;
}

export function routeParent(id: RouteId): RouteId | undefined {
  return definitions[id].parent as RouteId | undefined;
}

export function isRouteEnabled(id: RouteId): boolean {
  const route = definitions[id];
  const parent = routeParent(id);
  return (
    (!route.feature || isEnabled(route.feature)) &&
    (route.feature !== 'shopCheckout' || isEnabled('shop')) &&
    (!parent || isRouteEnabled(parent))
  );
}

export function resolveRoute(pathname: string, locale: Locale): RouteId | undefined {
  return routeIds.find((id) => routePath(id, locale) === pathname && isRouteEnabled(id));
}

export function routeAlternates(id: RouteId): Record<Locale, string> {
  return { ru: routePath(id, 'ru'), uk: routePath(id, 'uk') };
}

export function routeChildren(id: RouteId): RouteId[] {
  return routeIds.filter((candidate) => routeParent(candidate) === id && isRouteEnabled(candidate));
}

export function routeBreadcrumbs(id: RouteId): RouteId[] {
  const parent = routeParent(id);
  return id === 'home'
    ? ['home']
    : [...(parent ? routeBreadcrumbs(parent) : ['home' as const]), id];
}

export function routeSchema(id: RouteId) {
  const route = definitions[id];
  return route.schema ?? (route.kind === 'list' ? 'CollectionPage' : 'WebPage');
}

export function publicRoutePaths(locale: Locale): string[] {
  return routeIds.filter((id) => isRouteIndexable(id)).map((id) => routePath(id, locale));
}

export function isRouteIndexable(id: RouteId, enabled = isRouteEnabled): boolean {
  return (
    enabled(id) &&
    (id !== 'polls' || !enabled('questions')) &&
    definitions[id].indexable !== false &&
    !definitions[id].pattern.includes('[')
  );
}
