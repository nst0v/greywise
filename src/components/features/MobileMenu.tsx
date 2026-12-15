'use client';

import {
  BookOpenText,
  ChartNoAxesColumn,
  Menu,
  MessageCircleQuestion,
  MessagesSquare,
  UsersRound,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';

import { MenuLinks, NavigationLink, type MenuItem } from '@/components/ui/menu-links';

import { LocaleSwitcher } from './LocaleSwitcher';

import type { navigationGroups } from '@/config/routes';

const menuSheetId = 'mobile-menu-sheet';
type Tab = Pick<MenuItem, 'href' | 'label' | 'hint'> & {
  id: (typeof navigationGroups.mobile)[number];
  shortLabel?: string;
};
const tabIcons = {
  home: BookOpenText,
  community: MessagesSquare,
  questions: MessageCircleQuestion,
  polls: ChartNoAxesColumn,
  fans: UsersRound,
};

export function MobileMenu({ tabs, items }: { tabs: Tab[]; items: MenuItem[] }) {
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<'idle' | 'open' | 'closed'>('idle');
  const open = state === 'open';
  const ToggleIcon = open ? X : Menu;

  useLayoutEffect(() => {
    if (state === 'closed') toggle.current?.focus({ preventScroll: true });
    const sheet = dialog.current;
    if (state !== 'open' || !sheet) return;
    sheet.showModal();
    const desktop = window.matchMedia('(min-width: 64rem)');
    const dismiss = () => sheet.close();
    desktop.addEventListener('change', dismiss);
    return () => desktop.removeEventListener('change', dismiss);
  }, [state]);

  // A modal makes its siblings inert. Keep the same tabs inside it while it is open.
  const bar = (
    <nav aria-label={t('navigation.mobile')} className="mobile-tabs">
      {tabs.map(({ id, href, label, shortLabel, hint }) => {
        const Icon = tabIcons[id];
        return (
          <NavigationLink href={href} hint={hint} key={id} section>
            <Icon size={21} strokeWidth={1.7} aria-hidden />
            {shortLabel && (
              <span aria-hidden className="min-[24rem]:hidden">
                {shortLabel}
              </span>
            )}
            <span className={shortLabel ? 'max-[24rem]:sr-only' : undefined}>{label}</span>
          </NavigationLink>
        );
      })}
      <button
        ref={toggle}
        aria-label={open ? t('site.collapseMenu') : t('site.menu')}
        aria-expanded={open}
        aria-controls={menuSheetId}
        aria-haspopup="dialog"
        onClick={() => (open ? dialog.current?.close() : setState('open'))}
        type="button"
      >
        <ToggleIcon size={21} strokeWidth={1.7} aria-hidden />
        <span>{t('navigation.menu')}</span>
      </button>
    </nav>
  );

  return (
    <div className="mobile-menu">
      {!open && bar}
      <dialog
        aria-label={t('site.navigation')}
        className="mobile-menu__sheet"
        id={menuSheetId}
        ref={dialog}
        onClose={() => setState('closed')}
      >
        <div className="mobile-menu__panel">
          <div className="mobile-menu__top">
            <LocaleSwitcher prefetchWhenVisible />
            <button className="text-button" onClick={() => dialog.current?.close()} type="button">
              {t('site.closeMenu')}
            </button>
          </div>
          <nav aria-label={t('site.navigation')} className="mobile-menu__links">
            <MenuLinks items={items} />
          </nav>
        </div>
        {open && bar}
      </dialog>
    </div>
  );
}
