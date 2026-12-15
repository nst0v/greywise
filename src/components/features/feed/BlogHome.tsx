import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
  PenLine,
  Pin,
} from 'lucide-react';
import { createTranslator } from 'next-intl';
import { Suspense } from 'react';

import { ArtistImage } from '@/components/ui/media';
import { PageLink as Link } from '@/components/ui/page-link';
import { loadNamespace } from '@/i18n/messages';
import { blogOpening } from '@/modules/feed/home';

import { isWideCover, PostLabel, PostRows } from './Archive';
import { Community } from './Community';
import styles from './feed.module.css';
import { Projects } from './More';

import type { Locale } from '@/i18n/config';

export async function BlogHome({ locale }: { locale: Locale }) {
  const [copy, { features, lead, vip, posts }] = await Promise.all([
    loadNamespace(locale, 'feed'),
    blogOpening(locale),
  ]);
  const t = createTranslator({ locale, namespace: 'feed', messages: { feed: copy } });
  const base = '/' + locale;
  return (
    <>
      <div className={styles.page}>
        <nav className={styles.topline} aria-label={t('eyebrow')}>
          <span className={lead?.pinned ? styles.pin : undefined}>
            {lead?.pinned ? (
              <Pin size={16} aria-hidden="true" />
            ) : (
              <PenLine size={16} aria-hidden="true" />
            )}
            {lead?.pinned ? t('pinned') : t('eyebrow')}
          </span>
          {features.questions && (
            <Link href={base + '/questions#ask'}>
              {t('ask')}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          )}
        </nav>
        {lead ? (
          <article className={styles.lead} data-photo={lead.photoShape}>
            {lead.cover ? (
              <ArtistImage
                {...lead.cover}
                aspect="16:9"
                sizes="(min-width: 66rem) 29rem, (min-width: 48rem) 44vw, (min-width: 32rem) 30rem, 92vw"
                className={[styles.cover, isWideCover(lead.cover) && styles.wide]
                  .filter(Boolean)
                  .join(' ')}
                placeholderLabel={lead.title}
                fallbackLabel={t('photoUnavailable')}
                priority
              />
            ) : null}
            <div className={styles.intro}>
              <div className={styles.byline}>
                {lead.pinned && (
                  <span className={styles.mark}>
                    <Pin size={15} aria-hidden />
                    <span className="sr-only">{t('pinned')}</span>
                  </span>
                )}
                <PostLabel post={lead} locale={locale} />
              </div>
              <h1>
                <Link href={base + lead.pathname}>{lead.title}</Link>
              </h1>
              {lead.description && <p>{lead.description}</p>}
              <div className={styles.actions}>
                <Link className={styles.primary} href={base + lead.pathname}>
                  {t('lead')}
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                {features.forum && (
                  <Link href={base + lead.pathname + '#post-comments'}>
                    <MessageCircle size={18} aria-hidden="true" />
                    {t('discuss')}
                  </Link>
                )}
              </div>
            </div>
          </article>
        ) : (
          <header className={styles.lead}>
            <h1>{t('eyebrow')}</h1>
            {features.blog && <p>{t('empty')}</p>}
          </header>
        )}
        {features.blog && (
          <section className={styles.list} aria-label={t('archive')}>
            <div className={styles.bar}>
              {posts.length > 0 && <h2>{t('latest')}</h2>}
              <Link href={base + '/journal'}>
                {t('archive')}
                <ArrowUpRight size={19} aria-hidden="true" />
              </Link>
            </div>
            {posts.length > 0 && <PostRows posts={posts} locale={locale} />}
            <div className={styles.browse}>
              <Link className={styles.indexLink} href={base + '/journal?rubrics=1#series'}>
                {t('series')}
                <ArrowDownRight size={18} aria-hidden="true" />
              </Link>
              {features.questions && (
                <Link className={styles.ask} href={base + '/questions#ask'}>
                  {t('ask')}
                  <ArrowUpRight size={17} aria-hidden />
                </Link>
              )}
            </div>
          </section>
        )}
      </div>
      <Suspense fallback={null}>
        <Community features={features} locale={locale} labels={copy.panels} />
        <Projects locale={locale} vip={vip} />
      </Suspense>
    </>
  );
}
