'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Link, usePathname } from '@/i18n/navigation';

import { LocaleSwitcher } from './LocaleSwitcher';

export type NavigationItem = { href: string; label: string };

export function MobileMenu({ tabs, items }: { tabs: NavigationItem[]; items: NavigationItem[] }) {
  const t = useTranslations();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <div className="mobile-menu">
      <nav aria-label={t('navigation.mobile')} className="mobile-tabs">
        {tabs.map(({ href, label }) => (
          <Link aria-current={pathname === href ? 'page' : undefined} href={href} key={href}>
            {label}
          </Link>
        ))}
        <button
          aria-label={t('site.menu')}
          aria-controls="mobile-menu-sheet"
          aria-haspopup="dialog"
          className="text-button"
          onClick={() => dialog.current?.showModal()}
          type="button"
        >
          {t('navigation.menu')}
        </button>
      </nav>
      <dialog
        aria-label={t('site.navigation')}
        className="mobile-menu__sheet"
        id="mobile-menu-sheet"
        ref={dialog}
      >
        <div className="mobile-menu__top">
          <LocaleSwitcher />
          <button className="text-button" onClick={() => dialog.current?.close()} type="button">
            {t('site.closeMenu')}
          </button>
        </div>
        <nav aria-label={t('site.navigation')} className="mobile-menu__links">
          {items.map(({ href, label }) => (
            <Link
              aria-current={pathname === href ? 'page' : undefined}
              href={href}
              key={href}
              onClick={() => dialog.current?.close()}
            >
              {label}
            </Link>
          ))}
        </nav>
      </dialog>
    </div>
  );
}
