'use client';

import { ArrowUpRight, Check } from 'lucide-react';

import { Link, usePathname } from '@/i18n/navigation';

export type MenuItem = {
  href: string;
  label: string;
  group?: 'community' | 'projects' | 'info';
};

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
        onClick={({ currentTarget }) => {
          currentTarget.closest('dialog')?.close();
          currentTarget.closest('details')?.removeAttribute('open');
        }}
      >
        <span className="hover-underline">{label}</span>
        <Icon size={16} strokeWidth={1.6} aria-hidden />
      </Link>
    );
  });
}
