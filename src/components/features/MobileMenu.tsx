'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Link } from '@/i18n/navigation';

import { LocaleSwitcher } from './LocaleSwitcher';

export function MobileMenu() {
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <div className="mobile-menu">
      <button className="text-button" onClick={() => dialog.current?.showModal()} type="button">
        {t('site.menu')}
      </button>
      <dialog aria-label={t('site.navigation')} className="mobile-menu__sheet" ref={dialog}>
        <div className="mobile-menu__top">
          <LocaleSwitcher />
          <button className="text-button" onClick={() => dialog.current?.close()} type="button">
            {t('site.closeMenu')}
          </button>
        </div>
        <nav aria-label={t('site.navigation')} className="mobile-menu__links">
          <Link href="/" onClick={() => dialog.current?.close()}>
            {t('navigation.home')}
          </Link>
          <Link href="/about" onClick={() => dialog.current?.close()}>
            {t('navigation.about')}
          </Link>
          <Link href="/privacy" onClick={() => dialog.current?.close()}>
            {t('navigation.privacy')}
          </Link>
        </nav>
      </dialog>
    </div>
  );
}
