import 'server-only';

import { getTranslations } from 'next-intl/server';

import type { Locale } from '@/i18n/config';

export async function staticPageCopy(locale: Locale, pathname: string) {
  const t = await getTranslations({ locale, namespace: 'seo' });
  const pages: Record<string, { title: string; description: string }> = {
    '/': { title: t('home.title'), description: t('home.description') },
    '/music': { title: t('music.title'), description: t('music.description') },
    '/watch': { title: t('watch.title'), description: t('watch.description') },
    '/journal': { title: t('journal.title'), description: t('journal.description') },
    '/courses': { title: t('courses.title'), description: t('courses.description') },
    '/events': { title: t('events.title'), description: t('events.description') },
    '/fans': { title: t('fans.title'), description: t('fans.description') },
    '/fans/videos': { title: t('fanVideos.title'), description: t('fanVideos.description') },
    '/fans/gallery': { title: t('gallery.title'), description: t('gallery.description') },
    '/fans/contests': { title: t('contests.title'), description: t('contests.description') },
    '/fans/leaderboard': {
      title: t('leaderboard.title'),
      description: t('leaderboard.description'),
    },
    '/fans/map': { title: t('cityMap.title'), description: t('cityMap.description') },
    '/fans/badges': { title: t('badges.title'), description: t('badges.description') },
    '/fans/of-the-month': {
      title: t('fanOfMonth.title'),
      description: t('fanOfMonth.description'),
    },
    '/community': { title: t('community.title'), description: t('community.description') },
    '/shop': { title: t('shop.title'), description: t('shop.description') },
    '/vip': { title: t('vip.title'), description: t('vip.description') },
    '/about': { title: t('about.title'), description: t('about.description') },
    '/press': { title: t('press.title'), description: t('press.description') },
    '/faq': { title: t('faq.title'), description: t('faq.description') },
  };
  return pages[pathname];
}
