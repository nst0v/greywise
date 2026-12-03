import { Stat } from '@/components/ui/primitives';

import type { ReactNode } from 'react';

export type Surface = 'paper' | 'paper-2' | 'peach' | 'olive' | 'ink' | 'inherit';

export function GhostTitle({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="ghost-title">
      {children}
    </span>
  );
}

export function SectionShell({
  surface = 'paper',
  title,
  ghost,
  overline,
  intro,
  id,
  children,
  className = '',
  headingLevel = 2,
}: {
  surface?: Surface;
  title: string;
  ghost?: string;
  overline?: string;
  intro?: string;
  id?: string;
  children?: ReactNode;
  className?: string;
  headingLevel?: 1 | 2;
}) {
  return (
    <section className={`section-shell surface-${surface} ${className}`} id={id}>
      <div className="section-shell__inner">
        <header className="section-heading">
          {ghost && <GhostTitle>{ghost}</GhostTitle>}
          {overline && <p className="brand-overline">{overline}</p>}
          {headingLevel === 1 ? (
            <h1 className="brand-title">{title}</h1>
          ) : (
            <h2 className="brand-title">{title}</h2>
          )}
          {intro && <p className="section-intro">{intro}</p>}
        </header>
        {children}
      </div>
    </section>
  );
}

export function Annotation({
  children,
  position = 'end',
  hairline = false,
}: {
  children: ReactNode;
  position?: 'start' | 'end';
  hairline?: boolean;
}) {
  return (
    <span className={`annotation annotation--${position}`} data-hairline={hairline}>
      {children}
    </span>
  );
}

export function HairlineCurve() {
  return (
    <svg aria-hidden="true" className="hairline-curve" viewBox="0 0 1200 220" fill="none">
      <path d="M8 172C220 172 240 24 490 60S790 250 1192 32" pathLength="1" />
      <circle cx="8" cy="172" r="4" />
      <circle cx="1192" cy="32" r="4" />
    </svg>
  );
}

export function StatsRow({ items }: { items: readonly { value: string; label: string }[] }) {
  return (
    <dl className="stats-row">
      {items.map((item) => (
        <Stat key={item.label} {...item} />
      ))}
    </dl>
  );
}
