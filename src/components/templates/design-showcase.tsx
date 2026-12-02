import { NextIntlClientProvider } from 'next-intl';

import {
  CourseCard,
  EventCard,
  PostCard,
  ProductCard,
  ThreadRow,
  UploadCard,
  VipLock,
} from '@/components/brand/cards';
import {
  Annotation,
  GhostTitle,
  HairlineCurve,
  SectionShell,
  StatsRow,
} from '@/components/brand/compositions';
import { ReelsField, FloatingReelCard } from '@/components/brand/reels';
import { DesignControls } from '@/components/features/DesignControls';
import { MiniPlayerButton, MiniPlayerProvider } from '@/components/features/MiniPlayer';
import { SurfacePreview } from '@/components/features/SurfacePreview';
import { ArtistImage, Player } from '@/components/ui/media';
import {
  Avatar,
  BadgeChip,
  EmptyState,
  ErrorState,
  PillButton,
  PlayCircleButton,
  Skeleton,
} from '@/components/ui/primitives';
import { SiteFooter } from '@/components/ui/site-footer';
import { SiteHeader } from '@/components/ui/site-header';
import { fontCoverage } from '@/config/font-coverage';
import { getCommonMessages } from '@/i18n/common';
import { getCatalog } from '@/i18n/messages';

import { getControlCopy } from './control-copy';
import {
  SampleHome,
  SampleMusic,
  SampleWatch,
  SampleEvents,
  SampleShop,
  SampleProfile,
} from './portal-blueprints';
import {
  getDesignTranslator,
  SampleCamera,
  SampleCourse,
  SampleEpisodes,
  SampleFans,
  SampleFaq,
  SampleFilm,
  SamplePlans,
  SamplePost,
} from './portal-samples';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';

export async function DesignShowcase({ locale }: { locale: Locale }) {
  const t: NamespacedTranslator<'design'> = await getDesignTranslator(locale);
  const messages = await getCatalog(locale, ['design']);
  const common = getCommonMessages(locale);
  const blueprints = [
    {
      id: 'music',
      label: common.navigation.music,
      component: <SampleMusic t={t} locale={locale} />,
    },
    {
      id: 'watch',
      label: common.navigation.watch,
      component: <SampleWatch t={t} locale={locale} />,
    },
    {
      id: 'events',
      label: common.navigation.events,
      component: <SampleEvents t={t} locale={locale} />,
    },
    { id: 'shop', label: common.navigation.shop, component: <SampleShop t={t} locale={locale} /> },
    {
      id: 'profile',
      label: common.navigation.account,
      component: <SampleProfile t={t} locale={locale} />,
    },
  ];
  const surfaces = [
    ['paper', t('paper')],
    ['peach', t('peach')],
    ['olive', t('olive')],
    ['ink', t('ink')],
  ] as const;
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <MiniPlayerProvider>
        <SiteHeader locale={locale} preview />
        <div lang={locale} className="design-showcase">
          <header className="design-masthead">
            <p className="brand-overline">{t('preview')}</p>
            <h1>{t('title')}</h1>
            <p>{t('description')}</p>
            <p>{t('count', { count: 22 })}</p>
            <nav className="design-actions" aria-label={t('samples')}>
              <a href="#components">{t('components')}</a>
              <a href="#sample-home">{t('home')}</a>
              <a href="#sample-course">{t('course')}</a>
              <a href="#sample-post">{t('post')}</a>
              <a href="#sample-fans">{t('fans')}</a>
              {blueprints.map(({ id, label }) => (
                <a href={`#sample-${id}`} key={id}>
                  {label}
                </a>
              ))}
            </nav>
          </header>
          <SectionShell surface="paper" title={t('type')} id="components">
            <p className="design-display" data-font-coverage="body">
              {fontCoverage}
            </p>
            <p data-font-coverage="ui">{fontCoverage}</p>
            <p className="design-script" data-font-coverage="script">
              {t('glyphs')}
            </p>
            <Annotation position="end">{t('script')}</Annotation>
            <HairlineCurve />
            <GhostTitle>{t('components')}</GhostTitle>
          </SectionShell>
          <div className="design-surface-grid">
            {surfaces.map(([surface, label]) => (
              <section
                key={surface}
                className={`surface-${surface} design-swatch`}
                aria-label={label}
              >
                <p className="brand-overline">{label}</p>
                <h2>{t('surfaces')}</h2>
                <p>{t('script')}</p>
                <div className="design-actions">
                  <PillButton
                    variant={surface === 'ink' || surface === 'olive' ? 'cream' : 'ink'}
                    icon="play"
                  >
                    {t('listen')}
                  </PillButton>
                  <PillButton variant="outline" icon="arrow">
                    {t('more')}
                  </PillButton>
                  <PillButton variant="outline" disabled>
                    {t('buy')}
                  </PillButton>
                </div>
                <BadgeChip>{t('badge')}</BadgeChip>
                <DesignControls copy={getControlCopy(t)} />
              </section>
            ))}
          </div>
          <SurfacePreview
            label={t('surfaces')}
            labels={surfaces.map(([value, label]) => ({ value, label }))}
          >
            {' '}
            <SectionShell surface="inherit" title={t('controls')}>
              <div className="design-actions">
                <PillButton icon="play">{t('listen')}</PillButton>
                <PillButton variant="olive" icon="plus">
                  {t('join')}
                </PillButton>
                <PillButton variant="outline" icon="arrow">
                  {t('more')}
                </PillButton>
                <PillButton variant="cream" icon="calendar">
                  {t('event')}
                </PillButton>
                <PlayCircleButton label={t('listen')} />
                <Avatar name={t('artist')} />
                <BadgeChip tone="olive">{t('badge')}</BadgeChip>
                <BadgeChip tone="ink">{t('vip')}</BadgeChip>
              </div>
            </SectionShell>
            <SectionShell surface="inherit" title={t('states')}>
              <div className="design-state-grid">
                <Skeleton label={t('loading')} variant="card" />
                <Skeleton label={t('loading')} variant="avatar" />
                <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />
                <ErrorState
                  title={t('error')}
                  description={t('errorDescription')}
                  action={
                    <PillButton variant="outline" href="/styleguide">
                      {t('retry')}
                    </PillButton>
                  }
                />
              </div>
            </SectionShell>
            <SectionShell surface="inherit" title={t('media')}>
              <div className="design-media-grid">
                <ArtistImage alt={t('photo')} placeholderLabel={t('photo')} aspect="9:16" />
                <ArtistImage alt={t('photo')} placeholderLabel={t('photo')} aspect="4:5" />
                <ArtistImage alt={t('photo')} placeholderLabel={t('photo')} aspect="1:1" />
                <ArtistImage alt={t('photo')} placeholderLabel={t('photo')} aspect="16:9" />
              </div>
              <Player title={t('player')} emptyLabel={t('playerEmpty')} />
              <SampleFilm t={t} />
              <SampleFilm t={t} orientation="vertical" />
              <ReelsField label={t('media')}>
                <FloatingReelCard
                  title={t('reelTitle')}
                  platform={t('platform')}
                  placeholder={t('reel')}
                  action={<MiniPlayerButton />}
                />
                <FloatingReelCard
                  title={t('reelTitle2')}
                  platform={t('story')}
                  placeholder={t('reel')}
                  href={`/${locale}/watch`}
                />
              </ReelsField>
            </SectionShell>
            <SectionShell surface="inherit" title={t('components')}>
              <div className="design-content-grid">
                <PostCard
                  title={t('editorialTitle')}
                  description={t('editorialIntro')}
                  imageLabel={t('photo')}
                  href={`/${locale}/journal`}
                  actionLabel={t('more')}
                />
                <CourseCard
                  title={t('program')}
                  description={t('programIntro')}
                  imageLabel={t('photo')}
                  href={`/${locale}/courses`}
                  actionLabel={t('more')}
                />
                <ProductCard
                  title={t('product')}
                  imageLabel={t('photo')}
                  price={t('alternativePrice')}
                  actionLabel={t('buy')}
                />
                <EventCard
                  title={t('event')}
                  imageLabel={t('photo')}
                  description={t('eventMeta')}
                  href={`/${locale}/events`}
                  actionLabel={t('more')}
                />
                <UploadCard
                  title={t('upload')}
                  imageLabel={t('photo')}
                  status={t('uploadStatus')}
                />
                <VipLock
                  title={t('vip')}
                  description={t('vipDescription')}
                  actionLabel={t('join')}
                  href={`/${locale}/vip`}
                />
              </div>
              <ThreadRow
                title={t('thread')}
                href={`/${locale}/community`}
                author={t('artist')}
                activity={t('threadMeta')}
                replies={t('noCount')}
              />
              <StatsRow items={[{ value: t('noCount'), label: t('members') }]} />
              <p className="design-note">{t('profile')}</p>
            </SectionShell>
            <SectionShell surface="inherit" title={t('plans')}>
              <SamplePlans t={t} locale={locale} />
            </SectionShell>
            <SectionShell surface="inherit" title={t('faq')}>
              <SampleFaq t={t} />
            </SectionShell>
            <SampleCamera t={t} locale={locale} />
            <SectionShell surface="inherit" title={t('episodes')}>
              <SampleEpisodes t={t} locale={locale} />
            </SectionShell>
          </SurfacePreview>{' '}
          <section className="design-sample-label" id="sample-home">
            <h2>{t('home')}</h2>
            <p>{t('preview')}</p>
          </section>
          <SampleHome t={t} locale={locale} />
          <section className="design-sample-label" id="sample-course">
            <h2>{t('course')}</h2>
            <p>{t('preview')}</p>
          </section>
          <SampleCourse t={t} locale={locale} />
          <section className="design-sample-label" id="sample-post">
            <h2>{t('post')}</h2>
            <p>{t('preview')}</p>
          </section>
          <SamplePost t={t} locale={locale} />
          <section className="design-sample-label" id="sample-fans">
            <h2>{t('fans')}</h2>
            <p>{t('preview')}</p>
          </section>
          <SampleFans t={t} locale={locale} />
          {blueprints.map(({ id, label, component }) => (
            <div key={id}>
              <section className="design-sample-label" id={`sample-${id}`}>
                <h2>{label}</h2>
                <p>{t('preview')}</p>
              </section>
              {component}
            </div>
          ))}
        </div>
        <SiteFooter locale={locale} preview />
      </MiniPlayerProvider>
    </NextIntlClientProvider>
  );
}
