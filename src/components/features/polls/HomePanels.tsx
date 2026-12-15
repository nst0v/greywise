import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { isEnabled } from '@/config/features';
import { loadNamespace } from '@/i18n/messages';
import { listPicks } from '@/modules/polls/picks';
import { listPolls } from '@/modules/polls/read';
import { contentViewer } from '@/modules/public-content/service';
import { pollsHref } from '@/modules/questions/paths';
import { getSitePolicy } from '@/modules/settings/runtime';

import { PollCard } from './PollCard';
import styles from './polls.module.css';

import type { Locale } from '@/i18n/config';

export async function HomePoll({ locale }: { locale: Locale }) {
  const { features } = await getSitePolicy();
  if (!features.polls) return null;
  const [polls, data] = await Promise.all([
    loadNamespace(locale, 'polls'),
    contentViewer().then((viewer) => listPolls(viewer, locale, { featured: true })),
  ]);
  const poll = data.items[0];
  if (!poll) return null;
  return (
    <section className={`section-shell surface-olive ${styles.spread}`}>
      <div className="section-shell__inner">
        <NextIntlClientProvider locale={locale} messages={{ polls }}>
          <PollCard
            archiveHref={pollsHref(locale, features.questions)}
            poll={poll}
            locale={locale}
          />
        </NextIntlClientProvider>
      </div>
    </section>
  );
}

export async function HomeFanPicks({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  if (!isEnabled('fans') || !isEnabled('fanUploads')) return null;
  const [polls, picks] = await Promise.all([
    loadNamespace(locale, 'polls'),
    contentViewer().then(listPicks),
  ]);
  if (!picks.length) return null;
  const t = createTranslator({ locale, messages: { polls }, namespace: 'polls' });
  return (
    <section
      className={`section-shell ${compact ? styles.inline : `surface-peach ${styles.picks}`}`}
    >
      <div className="section-shell__inner">
        <header className={styles.workHeader}>
          <div>
            <p className={styles.hand}>{t('editorPick')}</p>
            <h2 className={styles.workTitle}>{t('picks')}</h2>
          </div>
          <NextLink className={styles.more} prefetch={false} href={`/${locale}/fans/gallery`}>
            {t('gallery')}
            <ArrowUpRight aria-hidden="true" size={18} />
          </NextLink>
        </header>
        <div className={styles.gallery}>
          {picks.map((entry) => (
            <NextLink
              key={entry.id}
              prefetch={false}
              className={styles.work}
              href={`/${locale}/fans/videos/${entry.id}`}
            >
              <figure>
                {entry.src ? (
                  <Image
                    className={styles.photo}
                    src={entry.src}
                    width={800}
                    height={600}
                    alt=""
                    unoptimized
                  />
                ) : (
                  <blockquote className={styles.quote} lang={entry.language}>
                    {entry.quote || entry.caption || t('fanWork')}
                  </blockquote>
                )}
                <figcaption className={styles.caption}>
                  {entry.nickname && <span>@{entry.nickname}</span>}
                  <span lang={entry.language}>{entry.caption || t('fanWork')}</span>
                </figcaption>
              </figure>
            </NextLink>
          ))}
        </div>
      </div>
    </section>
  );
}
