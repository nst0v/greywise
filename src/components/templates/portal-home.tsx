import { EventCard, PostCard } from '@/components/brand/cards';
import { Annotation, HairlineCurve, SectionShell } from '@/components/brand/compositions';
import { FloatingReelCard, ReelsField } from '@/components/brand/reels';
import { ArtistImage, Player } from '@/components/ui/media';
import { EmptyState, PillButton } from '@/components/ui/primitives';
import { isRouteEnabled, routeIds, routeParent, routePath } from '@/config/routes';
import { getCommonMessages } from '@/i18n/common';
import { Link } from '@/i18n/navigation';

import type { RouteId } from '@/config/routes';
import type { Locale } from '@/i18n/config';

export function PortalHome({
  locale,
  headingLevel = 1,
  preferredRoutes = [],
}: {
  locale: Locale;
  headingLevel?: 1 | 2;
  preferredRoutes?: RouteId[];
}) {
  const messages = getCommonMessages(locale);
  const musicEnabled = isRouteEnabled('music');
  const fansEnabled = isRouteEnabled('fans');
  const watchEnabled = isRouteEnabled('watch');
  const journalEnabled = isRouteEnabled('journal');
  const communityEnabled = isRouteEnabled('community');
  const eventsEnabled = isRouteEnabled('events');
  const Title = headingLevel === 1 ? 'h1' : 'h2';
  const sections = routeIds.filter((id) => id !== 'home' && !routeParent(id) && isRouteEnabled(id));
  const reelTitles = [
    messages.portalHome.clips,
    messages.portalHome.backstage,
    messages.portalHome.performances,
  ];

  return (
    <>
      <section className="section-shell surface-paper portal-home-hero">
        <div className="section-shell__inner">
          <div className="portal-home-opening">
            <header className="section-heading">
              <p className="brand-overline">{messages.home.eyebrow}</p>
              <Title className="brand-title portal-home-title">{messages.home.title}</Title>
              <p className="section-intro">{messages.home.description}</p>
              <p className="design-note">{messages.home.status}</p>
              <div className="design-actions">
                {musicEnabled && (
                  <PillButton href={`/${locale}${routePath('music', locale)}`} icon="play">
                    {messages.player.enable}
                  </PillButton>
                )}
                {fansEnabled && (
                  <PillButton
                    href={`/${locale}${routePath('fans', locale)}`}
                    icon="plus"
                    variant="outline"
                  >
                    {messages.portalHome.clubAction}
                  </PillButton>
                )}
              </div>
            </header>
            {musicEnabled && (
              <div className="portal-home-release">
                <ArtistImage
                  alt={messages.portalHome.coverPlaceholder}
                  placeholderLabel={messages.portalHome.coverPlaceholder}
                  aspect="1:1"
                />
                <Player title={messages.portalHome.musicTitle} emptyLabel={messages.player.empty} />
              </div>
            )}
          </div>
          <p className="design-script">{messages.portalHome.annotation}</p>
          <HairlineCurve />
        </div>
      </section>

      {preferredRoutes.length > 0 && (
        <SectionShell surface="paper" title={messages.portalHome.forYouTitle}>
          <nav aria-label={messages.portalHome.forYouTitle}>
            <ul className="portal-home-index">
              {preferredRoutes.map((id) => (
                <li key={id}>
                  <Link href={routePath(id, locale)}>{messages.routes[id]}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </SectionShell>
      )}

      {watchEnabled && (
        <SectionShell
          surface="paper-2"
          title={messages.navigation.watch}
          ghost={messages.navigation.watch}
          intro={messages.portalHome.watchIntro}
          className="portal-home-watch"
        >
          <ReelsField label={messages.navigation.watch}>
            {reelTitles.map((title) => (
              <FloatingReelCard
                key={title}
                title={title}
                platform={messages.navigation.watch}
                placeholder={messages.portalHome.videoPlaceholder}
                href={`/${locale}${routePath('watch', locale)}`}
              />
            ))}
          </ReelsField>
          <PillButton
            variant="outline"
            icon="arrow"
            href={`/${locale}${routePath('watch', locale)}`}
          >
            {messages.portalHome.watchAction}
          </PillButton>
        </SectionShell>
      )}

      {journalEnabled && (
        <SectionShell
          surface="paper"
          title={messages.navigation.journal}
          intro={messages.portalHome.journalIntro}
          className="portal-home-journal"
        >
          <div className="portal-home-editorial">
            <PostCard
              title={messages.portalHome.journalTitle}
              description={messages.portalHome.journalEmpty}
              imageLabel={messages.portalHome.photoPlaceholder}
              actionLabel={messages.portalHome.journalAction}
              href={`/${locale}${routePath('journal', locale)}`}
            />
            <p className="design-script">{messages.portalHome.journalNote}</p>
          </div>
        </SectionShell>
      )}

      {fansEnabled && (
        <SectionShell
          surface="olive"
          title={messages.portalHome.clubTitle}
          intro={messages.portalHome.clubIntro}
          className="portal-home-club"
        >
          <EmptyState
            title={messages.portalHome.clubEmptyTitle}
            description={messages.portalHome.clubEmpty}
          />
          <div className="design-actions">
            <PillButton variant="cream" icon="plus" href={`/${locale}${routePath('fans', locale)}`}>
              {messages.portalHome.clubAction}
            </PillButton>
            {communityEnabled && (
              <PillButton
                variant="outline"
                icon="arrow"
                href={`/${locale}${routePath('community', locale)}`}
              >
                {messages.navigation.community}
              </PillButton>
            )}
          </div>
        </SectionShell>
      )}

      {eventsEnabled && (
        <SectionShell
          surface="peach"
          title={messages.navigation.events}
          intro={messages.portalHome.eventIntro}
          className="portal-home-events"
        >
          <EventCard
            title={messages.portalHome.eventTitle}
            description={messages.portalHome.eventEmpty}
            actionLabel={messages.navigation.events}
            href={`/${locale}${routePath('events', locale)}`}
          />
        </SectionShell>
      )}

      <SectionShell
        surface="paper"
        title={messages.skeleton.sections}
        className="portal-home-directory"
      >
        <nav aria-label={messages.skeleton.sections}>
          <ul className="portal-home-index">
            {sections.map((id) => (
              <li key={id}>
                <Link href={routePath(id, locale)}>{messages.routes[id]}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <Annotation position="end">{messages.portalHome.annotation}</Annotation>
      </SectionShell>
    </>
  );
}
