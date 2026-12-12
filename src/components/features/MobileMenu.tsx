'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Link, usePathname } from '@/i18n/navigation';

import { LocaleSwitcher } from './LocaleSwitcher';

import type { RefObject } from 'react';

export type NavigationItem = { href: string; label: string };
const menuSheetId = 'mobile-menu-sheet';

export function BottomTabBar({
  tabs,
  onOpenMenu,
  sheetId = menuSheetId,
}: {
  tabs: NavigationItem[];
  onOpenMenu: () => void;
  sheetId?: string;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  return (
    <nav aria-label={t('navigation.mobile')} className="mobile-tabs">
      {tabs.map(({ href, label }) => (
        <Link aria-current={pathname === href ? 'page' : undefined} href={href} key={href}>
          {label}
        </Link>
      ))}
      <button
        aria-label={t('site.menu')}
        aria-controls={sheetId}
        aria-haspopup="dialog"
        className="text-button"
        onClick={onOpenMenu}
        type="button"
      >
        {t('navigation.menu')}
      </button>
    </nav>
  );
}

export function MenuSheet({
  items,
  dialogRef,
  id = menuSheetId,
}: {
  items: NavigationItem[];
  dialogRef: RefObject<HTMLDialogElement | null>;
  id?: string;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  return (
    <dialog
      aria-label={t('site.navigation')}
      className="mobile-menu__sheet"
      id={id}
      ref={dialogRef}
    >
      <div className="mobile-menu__top">
        <LocaleSwitcher prefetchWhenVisible />
        <button className="text-button" onClick={() => dialogRef.current?.close()} type="button">
          {t('site.closeMenu')}
        </button>
      </div>
      <nav aria-label={t('site.navigation')} className="mobile-menu__links">
        {items.map(({ href, label }) => (
          <Link
            aria-current={pathname === href ? 'page' : undefined}
            href={href}
            key={href}
            onClick={() => dialogRef.current?.close()}
          >
            {label}
          </Link>
        ))}
      </nav>
    </dialog>
  );
}

export function MobileMenu({ tabs, items }: { tabs: NavigationItem[]; items: NavigationItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="mobile-menu">
      <BottomTabBar tabs={tabs} onOpenMenu={() => dialog.current?.showModal()} />
      <MenuSheet items={items} dialogRef={dialog} />
    </div>
  );
}
