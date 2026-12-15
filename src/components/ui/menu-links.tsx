'use client';

import { ArrowUpRight, Check } from 'lucide-react';

import { Link, usePathname } from '@/i18n/navigation';

import type { ReactNode } from 'react';

function currentSection(pathname: string, href: string) {
  if (pathname === href) return 'page';
  if (href === '/questions' && pathname.startsWith('/polls/')) return 'location';
  return href !== '/' && pathname.startsWith(href + '/') ? 'location' : undefined;
}

export function NavigationLink({
  href,
  hint,
  className,
  children,
  section = false,
}: {
  href: string;
  hint?: string;
  className?: string;
  children: ReactNode;
  section?: boolean;
}) {
  const pathname = usePathname();
  const current = currentSection(pathname, href);
  return (
    <Link
      href={href}
      aria-description={hint}
      className={className}
      aria-current={section || current === 'page' ? current : undefined}
      onClick={closeMenu}
    >
      {children}
    </Link>
  );
}

export type MenuItem = {
  href: string;
  label: string;
  group?: 'projects' | 'subscription' | 'info';
  hint?: string;
};

function closeMenu({ currentTarget }: { currentTarget: HTMLAnchorElement }) {
  currentTarget.closest('dialog')?.close();
  currentTarget.closest('details')?.removeAttribute('open');
}

export function MenuLinks({ items }: { items: MenuItem[] }) {
  const pathname = usePathname();
  return items.map(({ href, label, group, hint }, index) => {
    const current = currentSection(pathname, href);
    const Icon = current ? Check : ArrowUpRight;
    return (
      <Link
        key={href}
        href={href}
        className="menu-link"
        aria-current={current}
        data-divider={(index > 0 && group !== items[index - 1]?.group) || undefined}
        onClick={closeMenu}
      >
        <span>
          {label}
          {hint && <small>{hint}</small>}
        </span>
        <Icon size={16} strokeWidth={1.6} aria-hidden />
      </Link>
    );
  });
}
