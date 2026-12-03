'use client';

import { useTranslations } from 'next-intl';

export function useForumLabels() {
  const t = useTranslations('forum');
  return {
    ru: t('ru'),
    uk: t('uk'),
    other: t('other'),
    new: t('new'),
    hot: t('hot'),
    top: t('top'),
    unanswered: t('unanswered'),
    mine: t('mine'),
    followed: t('followed'),
    bold: t('bold'),
    italic: t('italic'),
    quote: t('quote'),
    spoiler: t('spoiler'),
    oldest: t('oldest'),
    newest: t('newest'),
    topReplies: t('topReplies'),
    fire: t('fire'),
    heart: t('heart'),
    tears: t('tears'),
    laugh: t('laugh'),
    clap: t('clap'),
    reportReasons: {
      spam: t('reportReasons.spam'),
      harassment: t('reportReasons.harassment'),
      hate: t('reportReasons.hate'),
      sexual: t('reportReasons.sexual'),
      copyright: t('reportReasons.copyright'),
      other: t('reportReasons.other'),
    },
  };
}
