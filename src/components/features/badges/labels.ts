import type { NamespacedTranslator } from '@/i18n/messages';

export function badgeLabels(t: NamespacedTranslator<'badges'>) {
  return {
    common: t('common'),
    rare: t('rare'),
    epic: t('epic'),
    legendary: t('legendary'),
    newcomer: t('newcomer'),
    fan: t('fan'),
    superfan: t('superfan'),
    legend: t('legend'),
    fans: t('fans'),
    videos: t('videos'),
    cities: t('cities'),
    concerts: t('concerts'),
    gallery: t('gallery'),
    contests: t('contests'),
    leaderboard: t('leaderboard'),
    map: t('map'),
    avatar: t('avatar'),
    interests: t('interests'),
    reaction: t('reaction'),
    post: t('post'),
    fanCam: t('fanCam'),
  };
}
