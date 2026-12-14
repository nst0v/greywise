import { cva } from 'class-variance-authority';
import { ArrowUpRight, CalendarDays, Play } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';

import { isPageHref } from '@/modules/i18n/path';

import type { ComponentProps, ReactNode } from 'react';

const avatarSizes = '64px';

const pill = cva('pill-button', {
  variants: {
    variant: {
      ink: 'pill-button--ink',
      olive: 'pill-button--olive',
      outline: 'pill-button--outline',
      cream: 'pill-button--cream',
    },
  },
  defaultVariants: { variant: 'ink' },
});

type PillIcon = 'play' | 'plus' | 'arrow' | 'calendar';
type PillBase = {
  variant?: 'ink' | 'olive' | 'outline' | 'cream';
  icon?: PillIcon;
  children: ReactNode;
  className?: string;
};
export type PillButtonProps = PillBase &
  (
    | ({ href: string; disabled?: boolean } & Omit<ComponentProps<'a'>, keyof PillBase>)
    | ({ href?: undefined } & Omit<ComponentProps<'button'>, keyof PillBase>)
  );

export function PillButton({ variant, icon, className = '', ...props }: PillButtonProps) {
  const Icon =
    icon && icon !== 'plus'
      ? { play: Play, arrow: ArrowUpRight, calendar: CalendarDays }[icon]
      : undefined;
  const content = (
    <>
      {icon && (
        <span className="pill-button__icon" aria-hidden="true">
          {icon === 'plus' ? (
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          ) : (
            Icon && <Icon strokeWidth={1.5} />
          )}
        </span>
      )}
      <span className="pill-button__label">{props.children}</span>
    </>
  );
  const classes = `${pill({ variant })} ${className}`;
  if (props.href !== undefined) {
    const { href, disabled, ...linkProps } = props;
    if (disabled) {
      return (
        <button type="button" className={classes} disabled aria-label={props['aria-label']}>
          {content}
        </button>
      );
    }
    const Link =
      isPageHref(href) && (linkProps.download === undefined || linkProps.download === false)
        ? NextLink
        : 'a';
    return (
      <Link
        {...linkProps}
        {...(Link === NextLink ? { prefetch: false } : {})}
        className={classes}
        href={href}
      >
        {content}
      </Link>
    );
  }
  return (
    <button {...props} type={props.type ?? 'button'} className={classes}>
      {content}
    </button>
  );
}

export function PlayCircleButton({
  label,
  className = '',
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & { label: string }) {
  return (
    <button {...props} type="button" className={`play-circle-button ${className}`}>
      <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <circle cx="22" cy="22" r="20.5" stroke="currentColor" strokeWidth="1.25" />
        <path d="m18 14 12 8-12 8Z" stroke="currentColor" strokeWidth="1.25" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="brand-stat">
      <dt className="brand-stat__label">{label}</dt>
      <dd className="brand-stat__value">{value}</dd>
    </div>
  );
}

export function Avatar({
  src,
  name,
  className = '',
}: {
  src?: string;
  name: string;
  className?: string;
}) {
  return (
    <span className={`brand-avatar ${className}`} role="img" aria-label={name}>
      {src ? <Image src={src} alt="" fill sizes={avatarSizes} /> : name.slice(0, 1)}
    </span>
  );
}

export function BadgeChip({
  children,
  tone = 'default',
}: {
  children: ReactNode;
  tone?: 'default' | 'olive' | 'ink';
}) {
  return <span className={`badge-chip badge-chip--${tone}`}>{children}</span>;
}

export function Skeleton({
  label,
  variant = 'text',
}: {
  label: string;
  variant?: 'text' | 'card' | 'avatar';
}) {
  return (
    <div className={`brand-skeleton brand-skeleton--${variant}`} role="status">
      <span className="sr-only">{label}</span>
    </div>
  );
}

type FeedbackProps = { title: string; description: string; action?: ReactNode };

export function EmptyState({ title, description, action }: FeedbackProps) {
  return (
    <div className="feedback-state">
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title, description, action }: FeedbackProps) {
  return (
    <div className="feedback-state feedback-state--error" role="alert">
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
