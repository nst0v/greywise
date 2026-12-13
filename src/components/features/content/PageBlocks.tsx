import { Fragment } from 'react';

import {
  ChatFAQ,
  EpisodeCarousel,
  EpisodeCard,
  PlanCard,
  FilmStrip,
  FloatingReelCard,
  ReelsField,
  SectionShell,
  StatsRow,
  ViewfinderCTA,
} from '@/components/brand';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { localeConfig } from '@/i18n/config';
import { contentCopy } from '@/modules/public-content/copy';
import {
  contentInterests,
  number,
  publicHref,
  record,
  rows,
  text,
} from '@/modules/public-content/sanitize';

import { StoredInterests } from './ContentInteractions';
import { CoursePlans } from './CoursePlans';
import { EditorialBlock, safeBlockImage } from './RichText';

import type { ArtistImageProps } from '@/components/ui/media';
import type { Locale } from '@/i18n/config';
import type { PublicContent } from '@/modules/public-content/types';

const artistName = 'greywiese';
const pageHeading = 'h1';
const sectionHeading = 'h2';
const formatEpisodeDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
const formatPlanPrice = (amount: number, locale: Locale) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: localeConfig[locale].currency,
  }).format(amount / 100);
export function PageBlocks({
  blocks,
  locale,
  contentScope,
  headingLevel = 1,
  course,
  liveStats,
  latestItems = [],
  filmItems = [],
  reels = [],
}: {
  blocks: unknown[];
  locale: Locale;
  contentScope: string;
  headingLevel?: 1 | 2;
  course?: PublicContent;
  liveStats?: { value: string; label: string }[];
  latestItems?: PublicContent[];
  filmItems?: {
    src?: string;
    caption: string;
    placeholder: string;
    image?: Pick<ArtistImageProps, 'src' | 'alt' | 'focalPoint' | 'blurhash'>;
  }[];
  reels?: {
    title: string;
    platform: string;
    url?: string;
    poster?: Pick<ArtistImageProps, 'src' | 'alt' | 'focalPoint' | 'blurhash'>;
  }[];
}) {
  const copy = contentCopy(locale);
  const firstHero =
    headingLevel === 1 ? blocks.findIndex((block) => record(block).blockType === 'hero') : -1;
  return (
    <>
      {blocks.map((input, index) => {
        const block = record(input);
        const kind = text(block.blockType);
        const title = text(block.title);
        const body = text(block.text);
        let content;
        if (kind === 'hero') {
          const image = safeBlockImage(block.image);
          const Heading = index === firstHero ? pageHeading : sectionHeading;
          content = (
            <section
              className={`section-shell portal-hero surface-paper${image ? ' portal-hero--illustrated' : ''}`}
            >
              <div className="section-shell__inner">
                <div className="portal-hero__heading">
                  <Heading className="brand-title">{title || course?.title || copy.hero}</Heading>
                </div>
                {image ? (
                  <ArtistImage
                    {...image}
                    placeholderLabel={image.alt}
                    aspect="16:9"
                    priority={index === firstHero}
                  />
                ) : null}
                {body ? <p className="section-intro">{body}</p> : null}
                {(course?.reels ?? reels).length ? (
                  <ReelsField label={copy.latest}>
                    {(course?.reels ?? reels).map((reel, reelIndex) => (
                      <FloatingReelCard
                        key={reelIndex}
                        title={reel.title}
                        headingLevel={index === firstHero ? 2 : 3}
                        priority={index === firstHero && reelIndex === 0}
                        platform={reel.platform}
                        placeholder={reel.title}
                        href={reel.url}
                        image={reel.poster}
                      />
                    ))}
                  </ReelsField>
                ) : null}
                {text(block.buttonPath) ? (
                  <NextLink
                    className="pill-button pill-button--ink"
                    href={`/${locale}${text(block.buttonPath)}`}
                  >
                    {text(block.buttonLabel) || copy.read}
                  </NextLink>
                ) : null}
              </div>
            </section>
          );
        } else if (kind === 'manifesto')
          content = (
            <SectionShell title={title || copy.manifesto} surface="olive">
              <div className="content-manifesto">{body}</div>
            </SectionShell>
          );
        else if (kind === 'audienceChecklist')
          content = (
            <SectionShell title={title || copy.audience} surface="ink">
              <StoredInterests
                scope={`${contentScope}:block:${text(block.id)}`}
                items={contentInterests(block.items)}
                title={title || copy.audience}
                copy={copy}
              />
            </SectionShell>
          );
        else if (kind === 'statsRow')
          content = (
            <SectionShell
              title={title || (liveStats ? copy.manifesto : copy.program)}
              surface="paper"
            >
              <StatsRow
                items={
                  liveStats ??
                  rows(block.items).map((row) => ({
                    value: text(row.value),
                    label: text(row.label),
                  }))
                }
              />
            </SectionShell>
          );
        else if (kind === 'filmStrip')
          content = (
            <SectionShell title={title || copy.film}>
              <FilmStrip
                label={title || copy.film}
                items={
                  filmItems.length
                    ? filmItems
                    : rows(block.images).flatMap((input) => {
                        const image = safeBlockImage(input);
                        return image ? [{ caption: image.alt, placeholder: image.alt, image }] : [];
                      })
                }
              />
            </SectionShell>
          );
        else if (kind === 'reelsField')
          content = (
            <ReelsField label={title || copy.latest}>
              {rows(block.reels)
                .filter((reel) => (number(reel.minLevel) ?? 0) === 0)
                .map((reel, reelIndex) => {
                  const poster = safeBlockImage(reel.poster);
                  return (
                    <FloatingReelCard
                      key={number(reel.id) ?? reelIndex}
                      title={text(reel.title)}
                      platform={text(reel.platform)}
                      placeholder={text(reel.title)}
                      image={poster}
                      href={publicHref(reel.url)}
                    />
                  );
                })}
            </ReelsField>
          );
        else if (kind === 'plans' && course) content = <CoursePlans doc={course} locale={locale} />;
        else if (kind === 'plans')
          content = (
            <SectionShell title={title || copy.plans}>
              <div className="content-tariffs">
                {rows(block.plans).map((plan, planIndex) => {
                  const price = rows(plan.prices).find(
                    (price) => price.currency === localeConfig[locale].currency,
                  );
                  const amount = number(price?.amount);
                  return (
                    <PlanCard
                      key={planIndex}
                      title={text(plan.name)}
                      features={rows(plan.perks).map((perk) => ({
                        label: text(perk.text),
                        included: true,
                      }))}
                      price={
                        amount === undefined
                          ? copy.priceUnavailable
                          : formatPlanPrice(amount, locale)
                      }
                      actionLabel={copy.checkout}
                      imageLabel={text(plan.name)}
                      href={`/${locale}/vip`}
                    />
                  );
                })}
              </div>
            </SectionShell>
          );
        else if (kind === 'episodeCarousel' && !course)
          content = (
            <SectionShell title={title || copy.latest}>
              <EpisodeCarousel
                label={copy.latest}
                previousLabel={copy.previous}
                nextLabel={copy.next}
                progressLabel={copy.page}
              >
                {latestItems.map((item) => (
                  <EpisodeCard
                    key={`${item.collection}-${item.id}`}
                    title={item.title}
                    summary={item.description}
                    date={item.publishedAt ? formatEpisodeDate(item.publishedAt, locale) : ''}
                    dateTime={item.publishedAt}
                    imageLabel={item.cover?.alt ?? item.title}
                    image={item.cover}
                    href={`/${locale}${item.pathname}`}
                    actionLabel={copy.read}
                  />
                ))}
              </EpisodeCarousel>
            </SectionShell>
          );
        else if (kind === 'columnList')
          content = (
            <SectionShell title={title || copy.more} surface="peach">
              <ul className="content-columns">
                {rows(block.items).map((item, itemIndex) => (
                  <li key={itemIndex}>{text(item.text)}</li>
                ))}
              </ul>
            </SectionShell>
          );
        else if (kind === 'chatFAQ')
          content = (
            <SectionShell title={title || copy.faq}>
              <ChatFAQ
                title={title || copy.faq}
                questions={rows(block.items).map((item) => ({
                  question: text(item.question),
                  answer: text(item.answer),
                }))}
                artistName={artistName}
                onlineLabel={copy.faqOffline}
                placeholder={copy.question}
                sendLabel={copy.send}
                supportHref={`/${locale}/community`}
                unavailableLabel={copy.faqUnavailable}
              />
            </SectionShell>
          );
        else if (kind === 'viewfinderCTA')
          content = (
            <ViewfinderCTA
              title={title || copy.viewfinder}
              intro={body}
              cameraLabel={copy.camera}
              recordLabel={text(block.buttonLabel) || copy.record}
              closeLabel={copy.close}
              errorLabel={copy.cameraError}
              previewLabel={copy.cameraPreview}
              recLabel={copy.rec}
              href={
                publicHref(block.buttonPath) ? `/${locale}${text(block.buttonPath)}` : undefined
              }
            />
          );
        else if (kind === 'episodeCarousel' && course)
          content = (
            <SectionShell title={title || copy.program}>
              <EpisodeCarousel
                label={copy.program}
                previousLabel={copy.previous}
                nextLabel={copy.next}
                progressLabel={copy.page}
              >
                {course.episodes.map((episode) => (
                  <article className="episode-card" key={episode.number}>
                    <time dateTime={episode.releaseDate}>
                      {episode.releaseDate
                        ? formatEpisodeDate(episode.releaseDate, locale)
                        : episode.number}
                    </time>
                    <h3>{episode.title}</h3>
                    <p>{episode.summary}</p>
                    <NextLink
                      className="pill-button pill-button--outline"
                      href={`/${locale}/learn/${encodeURIComponent(course.slug)}/${episode.number}`}
                    >
                      {copy.read}
                    </NextLink>
                  </article>
                ))}
              </EpisodeCarousel>
            </SectionShell>
          );
        else
          content = (
            <div className="content-editorial-block">
              <EditorialBlock value={block} locale={locale} copy={copy} />
            </div>
          );
        return <Fragment key={index}>{content}</Fragment>;
      })}
    </>
  );
}
