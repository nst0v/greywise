'use client';

import {
  CalendarDays,
  ChevronDown,
  Clapperboard,
  Image as ImageIcon,
  MessageCircle,
  MessagesSquare,
  Music2,
  Newspaper,
  Sparkles,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';

import styles from './directory.module.css';

import type { Locale } from '@/i18n/config';
import type { ForumCategory } from '@/modules/forum/types';
import type { KeyboardEvent, ReactNode } from 'react';

const icons = new Map([
  ['news', Newspaper],
  ['music', Music2],
  ['clips', Clapperboard],
  ['concerts', CalendarDays],
  ['events', CalendarDays],
  ['art', ImageIcon],
  ['fan-art', ImageIcon],
  ['fanArt', ImageIcon],
  ['vip', Sparkles],
  ['vip-lounge', Sparkles],
]);

function SectionIcon({ item }: { item?: ForumCategory }) {
  const Icon = item
    ? (icons.get(item.icon) ?? icons.get(item.slug) ?? MessageCircle)
    : MessagesSquare;
  return <Icon size={20} aria-hidden />;
}

export function ForumSections({
  items,
  current,
  inThread,
  locale,
  query,
  children,
}: {
  items: ForumCategory[];
  current?: ForumCategory;
  inThread: boolean;
  locale: Locale;
  query: string;
  children?: ReactNode;
}) {
  const t = useTranslations('forum');
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const active = inThread ? 'location' : 'page';
  const home = '/' + locale + '/community';

  function closeOnEscape(event: KeyboardEvent) {
    if (expanded && event.key === 'Escape') {
      setExpanded(false);
      toggle.current?.focus();
    }
  }

  return (
    <nav className={styles.sections} aria-label={t('categories')}>
      <h2>{t('categories')}</h2>
      <button
        type="button"
        ref={toggle}
        onKeyDown={closeOnEscape}
        className={styles.sectionToggle}
        aria-controls={id}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <SectionIcon item={current} />
        <span>{current?.title ?? t('all')}</span>
        <ChevronDown size={18} aria-hidden />
      </button>
      <ul id={id} className={styles.sectionList}>
        <li>
          <NextLink
            href={home + query}
            aria-current={!current ? active : undefined}
            onKeyDown={closeOnEscape}
            onClick={() => setExpanded(false)}
          >
            <SectionIcon />
            <span>{t('all')}</span>
          </NextLink>
        </li>
        {items.map((item) => (
          <li key={item.id}>
            <NextLink
              href={home + '/' + item.slug + query}
              onKeyDown={closeOnEscape}
              onClick={() => setExpanded(false)}
              aria-current={current?.id === item.id ? active : undefined}
              title={item.description || undefined}
            >
              <SectionIcon item={item} />
              <span>
                {item.title}
                {item.isVipOnly && <small>{t('vip')}</small>}
                {item.isAdult && <small>{t('adult')}</small>}
              </span>
              <span className={styles.total} title={t('threads', { count: item.threadsCount })}>
                <span aria-hidden>{item.threadsCount}</span>
                <span className="sr-only">{t('threads', { count: item.threadsCount })}</span>
              </span>
            </NextLink>
          </li>
        ))}
      </ul>
      {children && <div className={styles.suggestion}>{children}</div>}
    </nav>
  );
}
