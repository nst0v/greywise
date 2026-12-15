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
import type { Catalog } from '@/i18n/messages';
import type { blogOpening } from '@/modules/feed/home';

const questionAnchor = 'questions';

type Props = {
  locale: Locale;
  features: Awaited<ReturnType<typeof blogOpening>>['features'];
  labels: Catalog['feed']['panels'];
};

export function Community({ locale, features, labels }: Props) {
  return (
    <div className={styles.group}>
      <h2 className={styles.heading}>{labels.title}</h2>
      {features.questions && (
        <FeedPanel
          label={labels.questions}
          icon={<MessageCircleQuestion aria-hidden />}
          anchor={questionAnchor}
        >
          <QuestionsTeaser locale={locale} />
        </FeedPanel>
      )}
      {features.watch && (
        <FeedPanel label={labels.video} icon={<Play aria-hidden />}>
          <BehindScenes locale={locale} />
        </FeedPanel>
      )}
      {features.forum && (
        <FeedPanel label={labels.forum} icon={<MessagesSquare aria-hidden />}>
          <ActiveTopics locale={locale} />
        </FeedPanel>
      )}
      {features.fans && features.fanUploads && (
        <FeedPanel label={labels.gallery} icon={<Images aria-hidden />}>
          <HomeFanPicks locale={locale} />
        </FeedPanel>
      )}
      {features.polls && (
        <FeedPanel label={labels.poll} icon={<ChartNoAxesColumn aria-hidden />}>
          <HomePoll locale={locale} />
        </FeedPanel>
      )}
    </div>
  );
}
