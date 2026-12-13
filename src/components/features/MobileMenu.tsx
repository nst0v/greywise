'use client';

import { BookOpenText, ChartNoAxesColumn, Menu, MessagesSquare, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { MenuLinks, NavigationLink, type MenuItem } from '@/components/ui/menu-links';

import { LocaleSwitcher } from './LocaleSwitcher';

import type { navigationGroups } from '@/config/routes';
import type { RefObject } from 'react';

const menuSheetId = 'mobile-menu-sheet';
type Tab = Pick<MenuItem, 'href' | 'label'> & { id: (typeof navigationGroups.mobile)[number] };
const tabIcons = {
  home: BookOpenText,
  community: MessagesSquare,
  polls: ChartNoAxesColumn,
  shop: ShoppingBag,
};

export function BottomTabBar({
  tabs,
  onOpenMenu,
  sheetId = menuSheetId,
}: {
  tabs: Tab[];
  onOpenMenu: () => void;
  sheetId?: string;
}) {
  const t = useTranslations();
  return (
    <nav aria-label={t('navigation.mobile')} className="mobile-tabs">
      {tabs.map(({ id, href, label }) => {
        const Icon = tabIcons[id];
        return (
          <NavigationLink href={href} key={id} section>
            <Icon size={21} strokeWidth={1.7} aria-hidden />
            <span>{label}</span>
          </NavigationLink>
        );
      })}
      <button
        aria-label={t('site.menu')}
        aria-controls={sheetId}
        aria-haspopup="dialog"
        onClick={onOpenMenu}
        type="button"
      >
        <Menu size={21} strokeWidth={1.7} aria-hidden />
        <span>{t('navigation.menu')}</span>
      </button>
    </nav>
  );
}

export function MenuSheet({
  items,
  dialogRef,
  id = menuSheetId,
}: {
  items: MenuItem[];
  dialogRef: RefObject<HTMLDialogElement | null>;
  id?: string;
}) {
  const t = useTranslations();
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
        <MenuLinks items={items} />
      </nav>
    </dialog>
  );
}

export function MobileMenu({ tabs, items }: { tabs: Tab[]; items: MenuItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="mobile-menu">
      <BottomTabBar tabs={tabs} onOpenMenu={() => dialog.current?.showModal()} />
      <MenuSheet items={items} dialogRef={dialog} />
    </div>
  );
}
