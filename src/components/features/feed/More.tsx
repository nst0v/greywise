import { ArrowUpRight, LockKeyhole, Play } from 'lucide-react';
import { headers } from 'next/headers';
import Link from 'next/link';
import { createTranslator } from 'next-intl';

import { getNavigationLabels } from '@/components/features/navigation-labels';
import { ArtistImage } from '@/components/ui/media';
import { routePath } from '@/config/routes';
import { loadNamespace } from '@/i18n/messages';
import { activeTopics } from '@/modules/feed/home';
import { getPreferredHomeRoutes } from '@/modules/feed/viewer';
import { contentCopy } from '@/modules/public-content/copy';
import { getContentList } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import styles from './feed.module.css';

import type { Locale } from '@/i18n/config';
import type { PublicContent } from '@/modules/public-content/types';

export async function BehindScenes({ locale }: { locale: Locale }) {
  const [{ docs }, feed] = await Promise.all([
    getContentList('videos', locale),
    loadNamespace(locale, 'feed'),
  ]);
  const t = createTranslator({ locale, namespace: 'feed', messages: { feed } });
  if (!docs.length) return null;
  return (
    <section className={styles.section}>
      <div className={styles.bar}>
        <h2>{t('watch')}</h2>
        <Link href={'/' + locale + '/watch'}>
          <span className="hover-underline">{t('allVideo')}</span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <div className={styles.clips}>
        {docs.slice(0, 3).map((video) => (
          <Link key={video.id} prefetch={false} href={'/' + locale + video.pathname}>
            {video.cover && (
              <ArtistImage {...video.cover} aspect="16:9" placeholderLabel={video.title} />
            )}
            <span>
              {video.cover ? (
                <Play aria-hidden="true" size={18} />
              ) : (
                <ArrowUpRight aria-hidden="true" size={18} />
              )}
              <span className="hover-underline">{video.title}</span>
            </span>
            {!video.cover && video.description && <p>{video.description}</p>}
          </Link>
        ))}
      </div>
    </section>
  );
}

export async function ActiveTopics({ locale }: { locale: Locale }) {
  const [items, feed] = await Promise.all([activeTopics(locale), loadNamespace(locale, 'feed')]);
  const t = createTranslator({ locale, namespace: 'feed', messages: { feed } });
  if (!items.length) return null;
  return (
    <section className={styles.section}>
      <div className={styles.bar}>
        <h2>{t('talking')}</h2>
        <Link href={'/' + locale + '/community'}>
          <span className="hover-underline">{t('forum')}</span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {items.map((item) => (
        <Link
          className={styles.topic}
          href={'/' + locale + '/community/t/' + item.id + '-discussion'}
          key={item.id}
          prefetch={false}
        >
          <span className="hover-underline">{item.title}</span>
          <small>{t('replies', { count: item.repliesCount })}</small>
        </Link>
      ))}
    </section>
  );
}

export async function Projects({ locale, vip }: { locale: Locale; vip?: PublicContent }) {
  const [feed, labels, { features }, preferred] = await Promise.all([
    loadNamespace(locale, 'feed'),
    getNavigationLabels(locale),
    getSitePolicy(),
    getPreferredHomeRoutes(await headers()),
  ]);
  const t = createTranslator({ locale, namespace: 'feed', messages: { feed } });
  const copy = contentCopy(locale);
  const projects = (['courses', 'music', 'events', 'shop'] as const)
    .filter((key) => features[key])
    .sort((a, b) => Number(preferred.includes(b)) - Number(preferred.includes(a)));
  return (
    <>
      {vip && (
        <section className={styles.section}>
          <div className={styles.meta}>
            <LockKeyhole size={16} aria-hidden="true" />
            {t('private')}
          </div>
          <Link href={'/' + locale + vip.pathname} className={styles.topic}>
            <span className="hover-underline">{vip.title}</span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </Link>
          {vip.description && <p>{vip.description}</p>}
          <Link
            className={styles.indexLink}
            href={'/' + locale + (vip.gate === 'granted' ? vip.pathname : '/vip')}
          >
            <span className="hover-underline">{vip.gate === 'granted' ? t('open') : t('vip')}</span>
          </Link>
        </section>
      )}
      {(projects.length > 0 || features.blog) && (
        <section className="surface-ink">
          <div className={styles.projects}>
            <h2>{t('project')}</h2>
            <div>
              {projects.map((key) => (
                <Link key={key} href={'/' + locale + routePath(key, locale)}>
                  <span className="hover-underline">{labels[key]}</span>
                  <ArrowUpRight size={22} aria-hidden="true" />
                </Link>
              ))}
              {features.blog && (
                <Link href={'/' + locale + '/news'}>
                  <span className="hover-underline">{copy.readNews}</span>
                  <ArrowUpRight size={22} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
