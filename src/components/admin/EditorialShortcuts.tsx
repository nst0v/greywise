import {
  ChartNoAxesColumn,
  ChevronDown,
  CircleHelp,
  Crown,
  Images,
  MessageCircle,
  PenLine,
  ShieldCheck,
  Star,
  Video,
} from 'lucide-react';
import Link from 'next/link';

import { adminCenterCopy } from '@/modules/admin-center/copy';

import styles from './EditorialDesk.module.css';

import type { Locale } from '@/i18n/config';
import type { SitePolicy } from '@/modules/settings/policy';
import type { LucideIcon } from 'lucide-react';

type Shortcut = [enabled: boolean, title: string, href: string, icon: LucideIcon];

export function EditorialShortcuts({
  locale,
  editor,
  features,
}: {
  locale: Locale;
  editor: boolean;
  features: SitePolicy['features'];
}) {
  const copy = adminCenterCopy[locale];
  const blog = editor && features.blog;
  const watch = editor && features.watch;
  const fans = features.fanUploads && features.fans;
  const primary: Shortcut[] = [
    [blog, copy.article, '/admin/center/post', PenLine],
    [editor, copy.photos, '/admin/center/photos', Images],
    [watch, copy.video, '/admin/collections/videos/create', Video],
    [blog && features.vip, copy.vip, '/admin/center/vip', Crown],
    [editor && features.polls, copy.poll, '/admin/collections/polls/create', ChartNoAxesColumn],
    [editor && features.questions, copy.questions, `/${locale}/questions`, CircleHelp],
    [editor && fans, copy.picks, `/${locale}/fans/gallery`, Star],
    [true, copy.moderation, '/admin/moderation', ShieldCheck],
    [features.chat, copy.chat, `/${locale}#chat`, MessageCircle],
  ];
  const other: [boolean, string, string][] = [
    [blog, copy.fullEditor, '/admin/collections/posts/create'],
    [blog, copy.news, '/admin/center/news'],
    [watch, copy.shortVideo, '/admin/collections/reels/create'],
    [watch, copy.reels, '/admin/center/reels'],
    [editor && features.events, copy.event, '/admin/collections/events/create'],
    [editor && features.forum, copy.forum, `/${locale}/community?compose=1`],
    [editor, copy.announcement, '/admin/collections/announcements/create'],
    [editor && fans && features.contests, copy.contest, '/admin/collections/contests/create'],
    [editor && features.courses, copy.course, '/admin/collections/courses/create'],
    [editor && features.shop, copy.store, '/admin/collections/products/create'],
    [editor && features.music, copy.track, '/admin/collections/tracks/create'],
    [fans, copy.uploads, '/admin/collections/fanUploads'],
    [features.forum, copy.pin, `/${locale}/community`],
  ];
  const secondary = other.filter(([enabled]) => enabled);
  return (
    <section className={styles.actions}>
      <h2>{copy.quick}</h2>
      <nav aria-label={copy.quick}>
        {primary
          .filter(([enabled]) => enabled)
          .map(([, title, href, Icon], index) => (
            <Link
              className={index === 0 ? styles.lead : undefined}
              key={href}
              href={href}
              prefetch={false}
            >
              <Icon size={18} aria-hidden="true" strokeWidth={1.7} />
              {title}
            </Link>
          ))}
      </nav>
      {secondary.length > 0 && (
        <details>
          <summary>
            {copy.other} <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <nav aria-label={copy.other}>
            {secondary.map(([, title, href]) => (
              <Link key={href} href={href} prefetch={false}>
                {title}
              </Link>
            ))}
          </nav>
        </details>
      )}
    </section>
  );
}
