import { getTranslations } from 'next-intl/server';

export async function getNavigationLabels() {
  const t = await getTranslations('navigation');
  return {
    home: t('home'),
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
