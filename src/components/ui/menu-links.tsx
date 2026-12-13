'use client';

import { ArrowUpRight, Check } from 'lucide-react';
import { useId } from 'react';

import { Link, usePathname } from '@/i18n/navigation';

import type { ReactNode } from 'react';

function currentSection(pathname: string, href: string) {
  if (pathname === href) return 'page';
  return href !== '/' && pathname.startsWith(href + '/') ? 'location' : undefined;
}

export function NavigationLink({
  href,
  className,
  children,
  section = false,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  section?: boolean;
}) {
  const pathname = usePathname();
  const current = currentSection(pathname, href);
  return (
    <Link
      href={href}
      className={className}
      aria-current={section || current === 'page' ? current : undefined}
    >
      {children}
    </Link>
  );
}

export type MenuItem = {
  href: string;
  label: string;
  group?: 'community' | 'projects' | 'subscription' | 'info';
  hint?: string;
};

function closeMenu({ currentTarget }: { currentTarget: HTMLAnchorElement }) {
  currentTarget.closest('dialog')?.close();
  currentTarget.closest('details')?.removeAttribute('open');
}

export function MenuLinks({ items }: { items: MenuItem[] }) {
  const pathname = usePathname();
  const menuId = useId();
  return items.map(({ href, label, group, hint }, index) => {
    const current = currentSection(pathname, href);
    const Icon = current ? Check : ArrowUpRight;
    const hintId = hint ? menuId + '-' + index : undefined;
    return (
      <Link
        key={href}
        href={href}
        className="menu-link"
        aria-current={current}
        aria-label={hint ? label : undefined}
        aria-describedby={hintId}
        data-divider={(index > 0 && group !== items[index - 1]?.group) || undefined}
        onClick={closeMenu}
      >
        <span>
          <span className="hover-underline">{label}</span>
          {hint && <small id={hintId}>{hint}</small>}
        </span>
        <Icon size={16} strokeWidth={1.6} aria-hidden />
      </Link>
    );
  });
}
