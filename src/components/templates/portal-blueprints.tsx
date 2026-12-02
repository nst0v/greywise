import { EventCard, PostCard, ProductCard, ThreadRow, UploadCard } from '@/components/brand/cards';
import { SectionShell } from '@/components/brand/compositions';
import { ArtistImage, Player } from '@/components/ui/media';
import { Select, Tabs } from '@/components/ui/overlays';
import { Avatar, BadgeChip, EmptyState, PillButton } from '@/components/ui/primitives';
import { getCommonMessages } from '@/i18n/common';
import { displayPrice } from '@/modules/pricing/prices';

import { PortalHome } from './portal-home';
import { SampleEpisodes } from './portal-samples';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';

type BlueprintProps = { t: NamespacedTranslator<'design'>; locale: Locale };

export function SampleHome({ locale }: BlueprintProps) {
  return (
    <div className="portal-sample" data-sample="home">
      <PortalHome locale={locale} headingLevel={2} />
    </div>
  );
}

export function SampleMusic({ t, locale }: BlueprintProps) {
  const common = getCommonMessages(locale);
  return (
    <div className="portal-sample" data-sample="music">
      <SectionShell
        surface="paper"
        title={common.navigation.music}
        ghost={common.navigation.music}
        intro={t('preview')}
      >
        <PostCard title={t('musicFeatured')} description={t('playerEmpty')} imageLabel={t('photo')}>
          <Player title={t('player')} emptyLabel={t('playerEmpty')} />
        </PostCard>
      </SectionShell>
      <SectionShell surface="peach" title={t('albums')}>
        <div className="design-content-grid">
          <ArtistImage alt={t('albumPlaceholder')} placeholderLabel={t('photo')} aspect="1:1" />
          <EmptyState title={t('albumPlaceholder')} description={t('unavailableDescription')} />
        </div>
      </SectionShell>
      <SectionShell surface="paper" title={t('trackList')}>
        <Player title={t('player')} emptyLabel={t('playerEmpty')} />
      </SectionShell>
      <SectionShell surface="olive" title={t('platforms')} intro={t('platformsHint')}>
        <PillButton variant="cream" disabled icon="play">
          {t('listen')}
        </PillButton>
      </SectionShell>
      <SectionShell surface="paper" title={t('discuss')}>
        <ThreadRow
          title={t('thread')}
          href={`/${locale}/community`}
          author={t('artist')}
          activity={t('threadMeta')}
          replies={t('noCount')}
        />
      </SectionShell>
      <SectionShell surface="peach" title={t('related')}>
        <SampleEpisodes t={t} locale={locale} />
      </SectionShell>
    </div>
  );
}

export function SampleWatch({ t, locale }: BlueprintProps) {
  const common = getCommonMessages(locale);
  const categories = [
    { value: 'clips', label: t('clips'), content: <SampleEpisodes t={t} locale={locale} /> },
    {
      value: 'backstage',
      label: t('backstage'),
      content: <SampleEpisodes t={t} locale={locale} />,
    },
    {
      value: 'performances',
      label: t('performances'),
      content: <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />,
    },
    {
      value: 'interviews',
      label: t('interviews'),
      content: <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />,
    },
  ];
  return (
    <div className="portal-sample" data-sample="watch">
      <SectionShell
        surface="paper"
        title={common.navigation.watch}
        ghost={common.navigation.watch}
        intro={t('preview')}
      >
        <ArtistImage alt={t('watchFeatured')} placeholderLabel={t('reel')} aspect="16:9" />
        <Player kind="video" title={t('watchFeatured')} emptyLabel={t('playerEmpty')} />
      </SectionShell>
      <SectionShell surface="peach" title={t('episodes')}>
        <Tabs label={common.navigation.watch} items={categories} />
      </SectionShell>
      <SectionShell surface="olive" title={t('related')}>
        <PillButton href={`/${locale}/music`} variant="cream" icon="play">
          {common.navigation.music}
        </PillButton>
      </SectionShell>
    </div>
  );
}

export function SampleEvents({ t, locale }: BlueprintProps) {
  const common = getCommonMessages(locale);
  const cityItems = [{ value: 'any', label: t('all') }];
  return (
    <div className="portal-sample" data-sample="events">
      <SectionShell
        surface="paper"
        title={common.navigation.events}
        ghost={common.navigation.events}
        intro={t('preview')}
      >
        <EventCard
          title={t('eventsUpcoming')}
          description={t('eventMeta')}
          imageLabel={t('photo')}
          actionLabel={t('date')}
        />
      </SectionShell>
      <SectionShell surface="peach" title={t('eventsUpcoming')}>
        <Select label={t('city')} items={cityItems} defaultValue={cityItems[0]?.value} />
        <EmptyState title={t('unavailable')} description={t('eventMeta')} />
      </SectionShell>
      <SectionShell surface="paper" title={t('eventsPast')}>
        <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />
      </SectionShell>
      <SectionShell surface="olive" title={t('related')}>
        <PillButton href={`/${locale}/fans/gallery`} variant="cream" icon="arrow">
          {common.routes.gallery}
        </PillButton>
      </SectionShell>
    </div>
  );
}

export function SampleShop({ t, locale }: BlueprintProps) {
  const common = getCommonMessages(locale);
  const price = displayPrice({
    locale,
    prices: [
      { currency: 'RUB', amount: 120000 },
      { currency: 'UAH', amount: 60000 },
    ],
  });
  const product = (
    <ProductCard
      title={t('product')}
      description={t('preview')}
      imageLabel={t('photo')}
      price={price.ok ? price.formatted : t('price')}
      actionLabel={t('buy')}
    />
  );
  const categories = [
    { value: 'things', label: t('shopThings'), content: product },
    {
      value: 'prints',
      label: t('shopPrints'),
      content: <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />,
    },
  ];
  return (
    <div className="portal-sample" data-sample="shop">
      <SectionShell
        surface="peach"
        title={t('shopDrop')}
        overline={common.navigation.shop}
        intro={t('preview')}
      >
        <ArtistImage alt={t('product')} placeholderLabel={t('photo')} aspect="16:9" />
      </SectionShell>
      <SectionShell surface="paper" title={common.navigation.shop} ghost={common.navigation.shop}>
        <Tabs label={common.navigation.shop} items={categories} />
      </SectionShell>
      <SectionShell surface="olive" title={t('related')}>
        <PillButton href={`/${locale}/journal`} variant="cream" icon="arrow">
          {common.navigation.journal}
        </PillButton>
      </SectionShell>
    </div>
  );
}

export function SampleProfile({ t, locale }: BlueprintProps) {
  const common = getCommonMessages(locale);
  return (
    <div className="portal-sample" data-sample="profile">
      <SectionShell
        surface="paper"
        title={t('profileName')}
        overline={common.routes.fanProfile}
        intro={t('profileIntro')}
      >
        <Avatar name={t('profileName')} />
        <PillButton variant="outline" href={`/${locale}/account`}>
          {common.routes.account}
        </PillButton>
      </SectionShell>
      <SectionShell surface="peach" title={t('badges')}>
        <BadgeChip>{t('badge')}</BadgeChip>
        <p>{t('badgeHint')}</p>
      </SectionShell>
      <SectionShell surface="paper" title={common.skeleton.uploads}>
        <UploadCard
          title={t('upload')}
          imageLabel={t('photo')}
          status={t('uploadStatus')}
          description={t('preview')}
        />
      </SectionShell>
      <SectionShell surface="olive" title={t('profileActivity')}>
        <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />
      </SectionShell>
    </div>
  );
}
