import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { BadgeChip, PillButton } from '@/components/ui/primitives';
import { Tooltip } from '@/components/ui/tooltip';
import { isPageHref } from '@/modules/i18n/path';

import type { Surface } from './compositions';
import type { ArtistImageProps } from '@/components/ui/media';
import type { ReactNode } from 'react';

type CardImage = Pick<ArtistImageProps, 'src' | 'alt' | 'focalPoint' | 'blurhash'>;

const nativeLink = 'a';
export function PlanCard({
  title,
  features,
  price,
  alternativePrice,
  installment,
  actionLabel,
  installmentLabel,
  soldOutLabel,
  seatsLabel,
  variant = 'paper',
  imageLabel,
  imageSrc,
  image,
  href,
  headingLevel = 3,
}: {
  title: string;
  features: readonly { label: string; included: boolean; hint?: string }[];
  price: string;
  alternativePrice?: string;
  installment?: string;
  actionLabel: string;
  installmentLabel?: string;
  soldOutLabel?: string;
  seatsLabel?: string;
  variant?: Extract<Surface, 'paper' | 'peach' | 'olive'>;
  imageLabel?: string;
  imageSrc?: string;
  image?: CardImage;
  href?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <article className={`plan-card surface-${variant}`}>
      {(imageSrc || image?.src || imageLabel) && (
        <ArtistImage
          src={imageSrc}
          alt={title}
          {...image}
          placeholderLabel={imageLabel ?? title}
          aspect="16:9"
        />
      )}
      <div className="plan-card__body">
        <Heading>{title}</Heading>
        {seatsLabel && <BadgeChip>{seatsLabel}</BadgeChip>}
        <ul className="plan-features">
          {features.map((feature) => (
            <li data-included={feature.included} key={feature.label}>
              <span className="plan-feature-mark" aria-hidden="true" />
              {feature.included ? <span>{feature.label}</span> : <s>{feature.label}</s>}
              {feature.hint && (
                <Tooltip label={feature.hint}>
                  <button type="button" className="feature-help" aria-label={feature.hint}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M9 8a3 3 0 0 1 6 0c0 3-3 2-3 5M12 17v.1"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                    </svg>
                  </button>
                </Tooltip>
              )}
            </li>
          ))}
        </ul>
        <p className="plan-price">{price}</p>
        {alternativePrice && <p className="plan-alternative">{alternativePrice}</p>}
        {installment && <p className="plan-installment">{installment}</p>}
        <PillButton
          href={href}
          disabled={Boolean(soldOutLabel) || !href}
          variant={variant === 'olive' ? 'cream' : 'ink'}
          icon="plus"
        >
          {soldOutLabel ?? actionLabel}
        </PillButton>
        {installmentLabel && (
          <PillButton
            href={href}
            disabled={Boolean(soldOutLabel) || !href}
            variant="outline"
            icon="arrow"
          >
            {installmentLabel}
          </PillButton>
        )}
      </div>
    </article>
  );
}

export function EpisodeCard({
  title,
  summary,
  date,
  dateTime,
  href,
  actionLabel,
  imageLabel,
  imageSrc,
  image,
}: {
  title: string;
  summary: string;
  date: string;
  dateTime?: string;
  href: string;
  actionLabel: string;
  imageLabel: string;
  imageSrc?: string;
  image?: CardImage;
}) {
  return (
    <article className="episode-card">
      <div className="episode-card__image">
        <ArtistImage
          src={imageSrc}
          alt={title}
          {...image}
          placeholderLabel={imageLabel}
          aspect="4:5"
        />
        <time dateTime={dateTime || undefined} className="date-pill">
          {date}
        </time>
      </div>
      <h3>{title}</h3>
      <p>{summary}</p>
      <PillButton href={href} variant="outline" icon="arrow">
        {actionLabel}
      </PillButton>
    </article>
  );
}

export function ColumnList({
  columns,
}: {
  columns: readonly {
    title: string;
    items: readonly { title: string; audience: string; href: string; thumbnailLabel: string }[];
  }[];
}) {
  return (
    <div className="column-list">
      {columns.map((column) => (
        <section key={column.title}>
          <h3>{column.title}</h3>
          <ul>
            {column.items.map((item) => {
              const ItemLink = isPageHref(item.href) ? NextLink : nativeLink;
              return (
                <li key={item.title}>
                  <ItemLink href={item.href}>
                    <span className="column-thumbnail" aria-hidden="true">
                      <ArtistImage alt="" placeholderLabel={item.thumbnailLabel} aspect="1:1" />
                    </span>
                    <span>
                      {item.title}
                      <small>{item.audience}</small>
                    </span>
                  </ItemLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

type ContentCardProps = {
  title: string;
  description?: string;
  href?: string;
  actionLabel?: string;
  imageLabel?: string;
  imageSrc?: string;
  image?: CardImage;
  headingLevel?: 2 | 3;
  meta?: string;
  children?: ReactNode;
};

function ContentCard({
  title,
  description,
  href,
  actionLabel,
  imageLabel,
  imageSrc,
  image,
  headingLevel = 3,
  meta,
  children,
  kind,
}: ContentCardProps & { kind: string }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <article className={`content-card content-card--${kind}`}>
      {(imageLabel || imageSrc || image) && (
        <ArtistImage
          src={imageSrc}
          alt={title}
          {...image}
          placeholderLabel={imageLabel ?? title}
          aspect={kind === 'post' ? '16:9' : '4:5'}
        />
      )}
      <div className="content-card__body">
        {meta && <p className="brand-overline">{meta}</p>}
        <Heading>{title}</Heading>
        {description && <p>{description}</p>}
        {children}
        {actionLabel && (
          <PillButton
            href={href}
            disabled={!href}
            variant="outline"
            icon={kind === 'event' ? 'calendar' : 'arrow'}
          >
            {actionLabel}
          </PillButton>
        )}
      </div>
    </article>
  );
}

export function PostCard(props: ContentCardProps) {
  return <ContentCard {...props} kind="post" />;
}
export function CourseCard(props: ContentCardProps) {
  return <ContentCard {...props} kind="course" />;
}
export function ProductCard({ price, ...props }: ContentCardProps & { price?: string }) {
  return (
    <ContentCard {...props} kind="product">
      {price && <p className="product-price">{price}</p>}
      {props.children}
    </ContentCard>
  );
}
export function EventCard({
  dateTime,
  date,
  ...props
}: ContentCardProps & { dateTime?: string; date?: string }) {
  return (
    <ContentCard {...props} kind="event">
      {date && <time dateTime={dateTime}>{date}</time>}
      {props.children}
    </ContentCard>
  );
}
export function UploadCard({ status, ...props }: ContentCardProps & { status: string }) {
  return (
    <ContentCard {...props} kind="upload">
      <BadgeChip>{status}</BadgeChip>
      {props.children}
    </ContentCard>
  );
}

export function ThreadRow({
  title,
  href,
  author,
  activity,
  replies,
  lockedLabel,
}: {
  title: string;
  href: string;
  author: string;
  activity: string;
  replies: string;
  lockedLabel?: string;
}) {
  const ThreadLink = isPageHref(href) ? NextLink : 'a';
  return (
    <article className="thread-row">
      <div>
        <ThreadLink href={href}>
          <h3>{title}</h3>
        </ThreadLink>
        <p>
          {author}
          <span aria-hidden="true"> · </span>
          {activity}
        </p>
      </div>
      <span>{replies}</span>
      {lockedLabel && <BadgeChip>{lockedLabel}</BadgeChip>}
    </article>
  );
}

export function VipLock({
  title,
  description,
  actionLabel,
  href,
}: {
  title: string;
  description: string;
  actionLabel: string;
  href?: string;
}) {
  return (
    <aside className="vip-lock surface-peach">
      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
        <rect x="7" y="14" width="18" height="14" rx="2" stroke="currentColor" />
        <path d="M11 14V9a5 5 0 0 1 10 0v5M16 19v4" stroke="currentColor" />
      </svg>
      <h3>{title}</h3>
      <p>{description}</p>
      <PillButton href={href} disabled={!href} variant="ink" icon="plus">
        {actionLabel}
      </PillButton>
    </aside>
  );
}
