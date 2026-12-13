/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Media tracks need keyboard scrolling in Safari. */
import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { isPageHref } from '@/modules/i18n/path';

import type { ArtistImageProps } from '@/components/ui/media';
import type { ReactNode } from 'react';

export function FloatingReelCard({
  title,
  platform,
  placeholder,
  views,
  likes,
  href,
  imageSrc,
  image,
  headingLevel = 3,
  priority = false,
  duplicate = false,
  action,
}: {
  title: string;
  platform: string;
  placeholder: string;
  views?: string;
  likes?: string;
  href?: string;
  imageSrc?: string;
  image?: Pick<ArtistImageProps, 'src' | 'alt' | 'focalPoint' | 'blurhash'>;
  headingLevel?: 2 | 3;
  priority?: boolean;
  duplicate?: boolean;
  action?: ReactNode;
}) {
  const ReelLink = href && isPageHref(href) ? NextLink : 'a';
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const content = (
    <>
      <ArtistImage
        src={imageSrc}
        alt={title}
        {...image}
        placeholderLabel={placeholder}
        aspect="9:16"
        priority={priority}
      />
      <div className="reel-card__copy">
        <span className="reel-platform">{platform}</span>
        <Heading>{title}</Heading>
        {(views || likes) && (
          <p className="reel-metrics">
            {views && <span>{views}</span>}
            {likes && <span>{likes}</span>}
          </p>
        )}
      </div>
    </>
  );
  return (
    <article className="reel-card">
      {href ? (
        <ReelLink href={href} tabIndex={duplicate ? -1 : undefined}>
          {content}
        </ReelLink>
      ) : (
        content
      )}
      {action && <div className="reel-card__action">{action}</div>}
    </article>
  );
}

export function ReelsField({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div aria-label={label} className="reels-field" role="group" tabIndex={0}>
      {children}
    </div>
  );
}

export function FilmStrip({
  items,
  label,
  orientation = 'horizontal',
}: {
  items: readonly {
    caption: string;
    placeholder: string;
    src?: string;
    image?: Pick<ArtistImageProps, 'src' | 'alt' | 'focalPoint' | 'blurhash'>;
  }[];
  label: string;
  orientation?: 'horizontal' | 'vertical';
}) {
  return (
    <div aria-label={label} className={`film-strip film-strip--${orientation}`} role="group">
      <div className="film-strip__track" tabIndex={0} role="group" aria-label={label}>
        {items.map((item) => (
          <figure key={item.caption}>
            <ArtistImage
              src={item.src}
              alt={item.caption}
              {...item.image}
              placeholderLabel={item.placeholder}
              aspect="4:5"
            />
            <figcaption>{item.caption}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
