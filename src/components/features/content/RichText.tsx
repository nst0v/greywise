import { Fragment } from 'react';

import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { isPageHref } from '@/modules/i18n/path';
import { headingId } from '@/modules/public-content/editorial';
import {
  lexicalText,
  number,
  publicHref,
  record,
  rows,
  text,
} from '@/modules/public-content/sanitize';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { ContentImage } from '@/modules/public-content/types';
import type { ReactNode } from 'react';

export function safeBlockImage(value: unknown): ContentImage | undefined {
  const source = record(value);
  const src = text(source.src);
  const point = record(source.focalPoint);
  const x = number(point.x),
    y = number(point.y);
  return src.startsWith('/api/media/file/')
    ? {
        src,
        alt: text(source.alt),
        blurhash: text(source.blurhash) || undefined,
        ...(x !== undefined && y !== undefined ? { focalPoint: { x, y } } : {}),
      }
    : undefined;
}
export function EditorialBlock({
  value,
  locale,
  copy,
}: {
  value: unknown;
  locale: string;
  copy: ContentCopy;
}): ReactNode {
  const block = record(value);
  const kind = text(block.blockType);
  const image = safeBlockImage(block.image);
  const reference = record(block.reference);
  const button = publicHref(block.buttonPath);
  const ButtonLink = button && isPageHref(button) ? NextLink : 'a';
  if (kind === 'divider') return <hr />;
  if (kind === 'callout')
    return (
      <aside className="content-callout surface-peach">
        {text(block.title) ? <h2>{text(block.title)}</h2> : null}
        <p>{text(block.text)}</p>
      </aside>
    );
  if (kind === 'pullQuote')
    return (
      <figure className="content-pullquote">
        <blockquote>{text(block.text)}</blockquote>
        {text(block.attribution) ? <figcaption>{text(block.attribution)}</figcaption> : null}
      </figure>
    );
  if (kind === 'image' && image)
    return (
      <figure>
        <ArtistImage {...image} placeholderLabel={image.alt} aspect="16:9" />
        {text(block.caption) ? <figcaption>{text(block.caption)}</figcaption> : null}
      </figure>
    );
  if (kind === 'gallery')
    return (
      <div className="content-editorial-gallery">
        {rows(block.images).map((value, index) => {
          const entry = safeBlockImage(value);
          return entry ? <ArtistImage key={index} {...entry} placeholderLabel={entry.alt} /> : null;
        })}
      </div>
    );
  if (kind === 'embed') {
    const url = publicHref(block.url);
    return url ? (
      <a
        className="pill-button pill-button--outline"
        href={url}
        rel="noopener noreferrer"
        target="_blank"
      >
        {text(block.title) || copy.loadVideo}
      </a>
    ) : null;
  }
  if (kind === 'courseCTA' || kind === 'episodeCarousel' || kind === 'plans') {
    const slug = text(reference.slug);
    return slug ? (
      <aside className="content-callout surface-olive">
        <h3>{text(reference.title)}</h3>
        <NextLink
          className="pill-button pill-button--cream"
          href={`/${locale}/courses/${encodeURIComponent(slug)}`}
        >
          {text(block.buttonLabel) || copy.read}
        </NextLink>
      </aside>
    ) : null;
  }
  if (kind === 'videoEmbed') {
    const slug = text(reference.slug);
    return slug ? (
      <NextLink
        className="pill-button pill-button--outline"
        href={`/${locale}/watch/${encodeURIComponent(slug)}`}
      >
        {text(block.caption) || copy.loadVideo}
      </NextLink>
    ) : null;
  }
  if (kind === 'richText') return <RichText value={block.body} locale={locale} copy={copy} />;
  return (
    <>
      {text(block.title) ? <h3>{text(block.title)}</h3> : null}
      {text(block.text) ? <p>{text(block.text)}</p> : null}
      {button ? (
        <ButtonLink
          className="pill-button pill-button--ink"
          href={button.startsWith('/') ? `/${locale}${button}` : button}
        >
          {text(block.buttonLabel) || copy.read}
        </ButtonLink>
      ) : null}
    </>
  );
}

export function RichText({
  value,
  locale,
  copy,
}: {
  value: unknown;
  locale: string;
  copy: ContentCopy;
}) {
  function render(input: unknown, index: number): ReactNode {
    const node = record(input);
    const kind = text(node.type);
    const children = rows(node.children).map((child, childIndex) => (
      <Fragment key={childIndex}>{render(child, childIndex)}</Fragment>
    ));
    if (kind === 'text') {
      let result: ReactNode = text(node.text);
      const format = number(node.format) ?? 0;
      if (format & 1) result = <strong>{result}</strong>;
      if (format & 2) result = <em>{result}</em>;
      if (format & 4) result = <s>{result}</s>;
      if (format & 8) result = <u>{result}</u>;
      if (format & 16) result = <code>{result}</code>;
      return result;
    }
    if (kind === 'linebreak') return <br />;
    if (kind === 'heading') {
      const tag = text(node.tag);
      const id = headingId(lexicalText(node), index);
      return tag === 'h3' ? (
        <h3 id={id}>{children}</h3>
      ) : tag === 'h4' ? (
        <h4 id={id}>{children}</h4>
      ) : (
        <h2 id={id}>{children}</h2>
      );
    }
    if (kind === 'paragraph') return <p>{children}</p>;
    if (kind === 'quote') return <blockquote>{children}</blockquote>;
    if (kind === 'list')
      return node.listType === 'number' ? (
        <ol start={number(node.start)}>{children}</ol>
      ) : (
        <ul>{children}</ul>
      );
    if (kind === 'listitem') return <li>{children}</li>;
    if (kind === 'link' || kind === 'autolink') {
      const url = publicHref(record(node.fields).url);
      const TextLink = url && isPageHref(url) ? NextLink : 'a';
      return url ? (
        <TextLink
          href={url}
          target={record(node.fields).newTab ? '_blank' : undefined}
          rel={record(node.fields).newTab ? 'noopener noreferrer' : undefined}
        >
          {children}
        </TextLink>
      ) : (
        children
      );
    }
    if (kind === 'upload') {
      const image = safeBlockImage(node.image);
      return image ? <ArtistImage {...image} placeholderLabel={image.alt} aspect="16:9" /> : null;
    }
    if (kind === 'block') return <EditorialBlock value={node.fields} locale={locale} copy={copy} />;
    if (kind === 'horizontalrule') return <hr />;
    return <>{children}</>;
  }
  const document = record(value);
  const nodes = rows(record(document.root).children);
  return (
    <div className="content-prose">
      {nodes.map((node, index) => (
        <Fragment key={index}>{render(node, index)}</Fragment>
      ))}
    </div>
  );
}
