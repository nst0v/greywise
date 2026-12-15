import {
  ChartNoAxesColumn,
  Images,
  MessageCircleQuestion,
  MessagesSquare,
  Play,
} from 'lucide-react';

import { HomeFanPicks, HomePoll } from '@/components/features/polls/HomePanels';
import { QuestionsTeaser } from '@/components/features/questions/QuestionsTeaser';

import { FeedPanel } from './FeedPanel';
import { ActiveTopics, BehindScenes } from './More';
import styles from './panels.module.css';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { blogOpening } from '@/modules/feed/home';

const questionAnchor = 'questions';

type Props = {
  locale: Locale;
  features: Awaited<ReturnType<typeof blogOpening>>['features'];
  t: NamespacedTranslator<'feed'>;
};

export function Community({ locale, features, t }: Props) {
  return (
    <div className={styles.group}>
      <h2 className={styles.heading}>{t('panels.title')}</h2>
      {features.questions && (
        <FeedPanel
          label={t('panels.questions')}
          icon={<MessageCircleQuestion aria-hidden />}
          anchor={questionAnchor}
        >
          <QuestionsTeaser locale={locale} />
        </FeedPanel>
      )}
      {features.watch && (
        <FeedPanel label={t('panels.video')} icon={<Play aria-hidden />}>
          <BehindScenes locale={locale} />
        </FeedPanel>
      )}
      {features.forum && (
        <FeedPanel label={t('panels.forum')} icon={<MessagesSquare aria-hidden />}>
          <ActiveTopics locale={locale} />
        </FeedPanel>
      )}
      {features.fans && features.fanUploads && (
        <FeedPanel label={t('panels.gallery')} icon={<Images aria-hidden />}>
          <HomeFanPicks locale={locale} />
        </FeedPanel>
      )}
      {features.polls && (
        <FeedPanel label={t('panels.poll')} icon={<ChartNoAxesColumn aria-hidden />}>
          <HomePoll locale={locale} />
        </FeedPanel>
      )}
    </div>
  );
}
