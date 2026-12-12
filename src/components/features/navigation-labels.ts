import { getLocale, getTranslations } from 'next-intl/server';

import type { Locale } from '@/i18n/config';

export async function getNavigationLabels(locale?: Locale) {
  const t = await getTranslations({
    locale: locale ?? (await getLocale()),
    namespace: 'navigation',
  });
  return {
    home: t('home'),
    questions: t('questions'),
    polls: t('polls'),
    music: t('music'),
    watch: t('watch'),
    journal: t('journal'),
    courses: t('courses'),
    fans: t('fans'),
    community: t('community'),
    events: t('events'),
    shop: t('shop'),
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
