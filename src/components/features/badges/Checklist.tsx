import { Check, Circle } from 'lucide-react';

import { EpisodeCarousel } from '@/components/brand';
import { PageLink } from '@/components/ui/page-link';

import { BadgeArt } from './BadgeArt';
import styles from './checklist.module.css';

import type { NamespacedTranslator } from '@/i18n/messages';
import type { TaskCard } from '@/modules/badges/checklists';

export function Checklist({ cards, t }: { cards: TaskCard[]; t: NamespacedTranslator<'badges'> }) {
  if (!cards.length) return null;
  const titles = {
    checklist: { title: t('checklist'), art: 'newcomer', surface: 'surface-peach' },
    communityTasks: { title: t('communityTasks'), art: 'top-commenter', surface: 'surface-olive' },
    collectionTasks: {
      title: t('collectionTasks'),
      art: 'level-superfan',
      surface: 'surface-peach',
    },
  };
  const labels = {
    avatar: t('avatar'),
    interests: t('interests'),
    reaction: t('reaction'),
    post: t('post'),
    fanCam: t('fanCam'),
    replyInClub: t('replyInClub'),
    getReaction: t('getReaction'),
    supportPosts: t('supportPosts'),
    shareWork: t('shareWork'),
    visitThreeDays: t('visitThreeDays'),
    firstMedal: t('firstMedal'),
    firstAccessory: t('firstAccessory'),
    pinAward: t('pinAward'),
    fiveAwards: t('fiveAwards'),
    earnSilver: t('earnSilver'),
  };
  return (
    <section className={styles.tasks} id="club-tasks">
      <EpisodeCarousel
        label={t('tasks')}
        previousLabel={t('previousTasks')}
        nextLabel={t('nextTasks')}
        progressLabel={t('taskCard')}
      >
        {cards.map(({ key, current, items }) => {
          const { title, art, surface } = titles[key];
          const summary = t('checklistProgress', { current, target: items.length });
          return (
            <article key={key} aria-labelledby={key} className={`${styles.card} ${surface}`}>
              <header>
                <h2 id={key}>{title}</h2>
                <BadgeArt code={art} />
              </header>
              <div>
                <p>{summary}</p>
                <progress
                  value={current}
                  max={items.length}
                  aria-labelledby={key}
                  aria-valuetext={summary}
                />
              </div>
              <ul>
                {items.map((item) => {
                  const Status = item.complete ? Check : Circle;
                  return (
                    <li key={item.key}>
                      <PageLink href={item.href}>
                        <Status size={17} aria-hidden />
                        {item.complete ? (
                          <>
                            <span className="sr-only">{t('stepDone')} </span>
                            <s>{labels[item.key]}</s>
                          </>
                        ) : (
                          labels[item.key]
                        )}
                      </PageLink>
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
      </EpisodeCarousel>
    </section>
  );
}
