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

import { isEnabled } from '@/config/features';
import { adminCenterCopy } from '@/modules/admin-center/copy';

import styles from './EditorialDesk.module.css';

import type { Locale } from '@/i18n/config';
import type { LucideIcon } from 'lucide-react';

type Shortcut = [enabled: boolean, title: string, href: string, icon: LucideIcon];

export function EditorialShortcuts({ locale, editor }: { locale: Locale; editor: boolean }) {
  const copy = adminCenterCopy[locale];
  const blog = editor && isEnabled('blog');
  const watch = editor && isEnabled('watch');
  const fans = isEnabled('fanUploads') && isEnabled('fans');
  const primary: Shortcut[] = [
    [blog, copy.article, '/admin/center/post', PenLine],
    [editor, copy.photos, '/admin/center/photos', Images],
    [watch, copy.video, '/admin/collections/videos/create', Video],
    [blog && isEnabled('vip'), copy.vip, '/admin/center/vip', Crown],
    [editor && isEnabled('polls'), copy.poll, '/admin/collections/polls/create', ChartNoAxesColumn],
    [editor && isEnabled('questions'), copy.questions, `/${locale}/questions`, CircleHelp],
    [editor && fans, copy.picks, `/${locale}/fans/gallery`, Star],
    [true, copy.moderation, '/admin/moderation', ShieldCheck],
    [isEnabled('chat'), copy.chat, `/${locale}#chat`, MessageCircle],
  ];
  const other: [boolean, string, string][] = [
    [blog, copy.fullEditor, '/admin/collections/posts/create'],
    [blog, copy.news, '/admin/center/news'],
    [watch, copy.shortVideo, '/admin/collections/reels/create'],
    [watch, copy.reels, '/admin/center/reels'],
    [editor && isEnabled('events'), copy.event, '/admin/collections/events/create'],
    [editor && isEnabled('forum'), copy.forum, `/${locale}/community?compose=1`],
    [editor, copy.announcement, '/admin/collections/announcements/create'],
    [editor && isEnabled('contests'), copy.contest, '/admin/collections/contests/create'],
    [editor && isEnabled('courses'), copy.course, '/admin/collections/courses/create'],
    [editor && isEnabled('shop'), copy.store, '/admin/collections/products/create'],
    [editor && isEnabled('music'), copy.track, '/admin/collections/tracks/create'],
    [fans, copy.uploads, '/admin/collections/fanUploads'],
    [isEnabled('forum'), copy.pin, `/${locale}/community`],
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
