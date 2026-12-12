'use client';

import { ArrowUpRight, Check } from 'lucide-react';

import { Link, usePathname } from '@/i18n/navigation';

import type { ReactNode } from 'react';

export function NavigationLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <Link href={href} className={className} aria-current={pathname === href ? 'page' : undefined}>
      {children}
    </Link>
  );
}

export type MenuItem = {
  href: string;
  label: string;
  group?: 'community' | 'projects' | 'info';
};

function closeMenu({ currentTarget }: { currentTarget: HTMLAnchorElement }) {
  currentTarget.closest('dialog')?.close();
  currentTarget.closest('details')?.removeAttribute('open');
}

export function MenuLinks({ items }: { items: MenuItem[] }) {
  const pathname = usePathname();
  return items.map(({ href, label, group }, index) => {
    const current = pathname === href;
    const Icon = current ? Check : ArrowUpRight;
    return (
      <Link
        key={href}
        href={href}
        className="menu-link"
        aria-current={current ? 'page' : undefined}
        data-divider={(index > 0 && group !== items[index - 1]?.group) || undefined}
        onClick={closeMenu}
      >
        <span className="hover-underline">{label}</span>
        <Icon size={16} strokeWidth={1.6} aria-hidden />
      </Link>
    );
  });
}
