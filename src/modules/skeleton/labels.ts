import 'server-only';

import { getTranslations } from 'next-intl/server';

import type { RouteId } from '@/config/routes';
import type { Locale } from '@/i18n/config';

export async function getRouteLabels(locale: Locale): Promise<Record<RouteId, string>> {
  const t = await getTranslations({ locale, namespace: 'routes' });
  return {
    home: t('home'),
    questions: t('questions'),
    polls: t('polls'),
    music: t('music'),
    album: t('album'),
    track: t('track'),
    watch: t('watch'),
    video: t('video'),
    fans: t('fans'),
    fanVideos: t('fanVideos'),
    fanVideo: t('fanVideo'),
    fanCam: t('fanCam'),
    gallery: t('gallery'),
    contests: t('contests'),
    contest: t('contest'),
    leaderboard: t('leaderboard'),
    cityMap: t('cityMap'),
    badges: t('badges'),
    fanOfMonth: t('fanOfMonth'),
    fanProfile: t('fanProfile'),
    community: t('community'),
    communityCategory: t('communityCategory'),
    thread: t('thread'),
    journal: t('journal'),
    post: t('post'),
    journalCategory: t('journalCategory'),
    journalTag: t('journalTag'),
    courses: t('courses'),
    course: t('course'),
    lesson: t('lesson'),
    events: t('events'),
    event: t('event'),
    shop: t('shop'),
    shopCategory: t('shopCategory'),
    product: t('product'),
    cart: t('cart'),
    checkout: t('checkout'),
    orders: t('orders'),
    order: t('order'),
    vip: t('vip'),
    account: t('account'),
    about: t('about'),
    press: t('press'),
    faq: t('faq'),
    rules: t('rules'),
    privacy: t('privacy'),
    terms: t('terms'),
    cookies: t('cookies'),
    copyright: t('copyright'),
    search: t('search'),
  };
}
