import { createTranslator } from 'next-intl';

import { ColumnList, EpisodeCard, PlanCard } from '@/components/brand/cards';
import { ChatFAQ } from '@/components/brand/chat-faq';
import { Annotation, HairlineCurve, SectionShell, StatsRow } from '@/components/brand/compositions';
import {
  AudienceChecklist,
  EpisodeCarousel,
  ReactionBar,
  ViewfinderCTA,
} from '@/components/brand/interactions';
import { FilmStrip, FloatingReelCard, ReelsField } from '@/components/brand/reels';
import { EmptyState, PillButton } from '@/components/ui/primitives';
import { getCommonMessages } from '@/i18n/common';
import { getCatalog } from '@/i18n/messages';
import { displayPrice } from '@/modules/pricing/prices';
import { contentCopy } from '@/modules/public-content/copy';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';

export async function getDesignTranslator(locale: Locale) {
  return createTranslator({
    locale,
    messages: await getCatalog(locale, ['design']),
    namespace: 'design',
    timeZone: 'UTC',
  });
}
type Copy = NamespacedTranslator<'design'>;
export type SampleProps = { t: Copy; locale: Locale };

export function SampleHero({ t, locale, course = false }: SampleProps & { course?: boolean }) {
  return (
    <SectionShell
      surface="paper"
      title={course ? t('courseTitle') : t('heroTitle')}
      overline={t('heroOverline')}
      intro={course ? t('programIntro') : t('heroIntro')}
      className="sample-hero"
    >
      <Annotation position="start" hairline>
        {course ? t('courseNote') : t('heroNote')}
      </Annotation>
      <Annotation position="end">{t('script')}</Annotation>
      <HairlineCurve />
      <div className="sample-hero__actions">
        <PillButton icon="play" href={`/${locale}/${course ? 'courses' : 'music'}`}>
          {t('listen')}
        </PillButton>
        <PillButton variant="outline" icon="plus" href={`/${locale}/fans`}>
          {t('join')}
        </PillButton>
      </div>
      <ReelsField label={t('media')}>
        <FloatingReelCard
          title={t('reelTitle')}
          platform={t('platform')}
          placeholder={t('reel')}
          views={t('views')}
          likes={t('likes')}
          href={`/${locale}/watch`}
        />
        <FloatingReelCard
          title={t('reelTitle2')}
          platform={t('story')}
          placeholder={t('reel')}
          views={t('views')}
          likes={t('likes')}
          href={`/${locale}/watch`}
        />
        <FloatingReelCard
          title={t('reelTitle3')}
          platform={t('platform')}
          placeholder={t('reel')}
          views={t('views')}
          likes={t('likes')}
          href={`/${locale}/watch`}
        />
        <FloatingReelCard
          title={t('filmCaption2')}
          platform={t('story')}
          placeholder={t('reel')}
          views={t('views')}
          likes={t('likes')}
          href={`/${locale}/watch`}
        />
      </ReelsField>
    </SectionShell>
  );
}

export function SampleFilm({
  t,
  orientation = 'horizontal',
}: {
  t: Copy;
  orientation?: 'horizontal' | 'vertical';
}) {
  return (
    <FilmStrip
      orientation={orientation}
      label={t('media')}
      items={[
        { caption: t('filmCaption'), placeholder: t('photo') },
        { caption: t('filmCaption2'), placeholder: t('photo') },
        { caption: t('filmCaption3'), placeholder: t('photo') },
      ]}
    />
  );
}
export function SampleStats({ t }: { t: Copy }) {
  return (
    <>
      <StatsRow
        items={[
          { value: t('noCount'), label: t('members') },
          { value: t('noCount'), label: t('tracks') },
          { value: t('noCount'), label: t('cities') },
        ]}
      />
      <p className="design-note">{t('noCountHint')}</p>
    </>
  );
}
export function SampleEpisodes({ t, locale }: SampleProps) {
  return (
    <EpisodeCarousel
      label={t('episodes')}
      previousLabel={t('back')}
      nextLabel={t('next')}
      progressLabel={t('progress')}
    >
      {[t('episode1'), t('episode2'), t('episode3')].map((title) => (
        <EpisodeCard
          key={title}
          title={title}
          summary={t('episodeSummary')}
          date={t('date')}
          dateTime=""
          href={`/${locale}/watch`}
          actionLabel={t('more')}
          imageLabel={t('photo')}
        />
      ))}
    </EpisodeCarousel>
  );
}
export function SamplePlans({ t, locale }: SampleProps) {
  const prices = [
    { currency: 'RUB' as const, amount: 120000 },
    { currency: 'UAH' as const, amount: 60000 },
  ];
  const primary = displayPrice({ locale, prices });
  const alternative = displayPrice({
    locale,
    prices,
    preferredCurrency: locale === 'ru' ? 'UAH' : 'RUB',
  });
  const plans = [
    ['paper', t('plan1')],
    ['peach', t('plan2')],
    ['olive', t('plan3')],
  ] as const;
  return (
    <div className="design-plan-grid">
      {plans.map(([variant, title], index) => (
        <PlanCard
          key={variant}
          variant={variant}
          title={title}
          imageLabel={t('photo')}
          features={[
            { label: t('feature1'), included: true, hint: t('featureHint') },
            { label: t('feature2'), included: true },
            { label: t('feature3'), included: index > 0 },
          ]}
          price={primary.ok ? primary.formatted : t('price')}
          alternativePrice={alternative.ok ? alternative.formatted : undefined}
          installment={t('installment')}
          actionLabel={index === 0 ? t('more') : t('buy')}
          href={index === 0 ? '#sample-course' : undefined}
          installmentLabel={t('installmentAction')}
          soldOutLabel={index === 2 ? t('soldOut') : undefined}
          seatsLabel={index === 1 ? t('seats') : undefined}
        />
      ))}
    </div>
  );
}
export function SampleFaq({ t, locale }: SampleProps) {
  const copy = contentCopy(locale);
  return (
    <ChatFAQ
      title={t('faq')}
      artistName={t('artist')}
      copy={{ faqChat: { ...copy.faqChat, status: t('online') } }}
      unavailableLabel={t('supportUnavailable')}
      questions={[
        { question: t('question1'), answer: t('answer1') },
        { question: t('question2'), answer: t('answer2') },
        { question: t('question3'), answer: t('answer3') },
      ]}
    />
  );
}
export function SampleCamera({ t, locale }: SampleProps) {
  return (
    <ViewfinderCTA
      title={t('cameraTitle')}
      intro={t('cameraIntro')}
      cameraLabel={t('camera')}
      recordLabel={t('record')}
      closeLabel={t('close')}
      errorLabel={t('cameraError')}
      previewLabel={t('cameraPreview')}
      recLabel={t('rec')}
      href={`/${locale}/fans/cam`}
    />
  );
}
export function SampleCourse({ t, locale }: SampleProps) {
  return (
    <div className="portal-sample" data-sample="course">
      <SampleHero t={t} locale={locale} course />
      <SectionShell surface="peach" title={t('manifesto')} intro={t('manifestoIntro')} />
      <SectionShell surface="olive" title={t('audience')}>
        <AudienceChecklist
          legend={t('audience')}
          items={[t('interest1'), t('interest2'), t('interest3')]}
        />
        <p className="design-note">{t('checklistHint')}</p>
      </SectionShell>
      <SectionShell surface="paper" title={t('program')} intro={t('programIntro')}>
        <SampleStats t={t} />
        <SampleFilm t={t} />
      </SectionShell>
      <SectionShell surface="paper" title={t('episodes')} ghost={t('episodes')}>
        <SampleEpisodes t={t} locale={locale} />
      </SectionShell>
      <SectionShell surface="peach" title={t('also')}>
        <ColumnList
          columns={[
            {
              title: t('practice'),
              items: [
                {
                  title: t('episode1'),
                  audience: t('all'),
                  href: `/${locale}/courses`,
                  thumbnailLabel: t('photo'),
                },
              ],
            },
            {
              title: t('conversations'),
              items: [
                {
                  title: t('episode2'),
                  audience: t('all'),
                  href: `/${locale}/courses`,
                  thumbnailLabel: t('photo'),
                },
              ],
            },
            {
              title: t('notes'),
              items: [
                {
                  title: t('episode3'),
                  audience: t('all'),
                  href: `/${locale}/courses`,
                  thumbnailLabel: t('photo'),
                },
              ],
            },
          ]}
        />
      </SectionShell>
      <SectionShell surface="paper" title={t('plans')} ghost={t('plansGhost')}>
        <SamplePlans t={t} locale={locale} />
      </SectionShell>
      <SampleFaq t={t} locale={locale} />
      <SampleCamera t={t} locale={locale} />
    </div>
  );
}
export function SamplePost({ t, locale }: SampleProps) {
  const reactions = [
    { label: t('heart'), count: 0 },
    { label: t('thanks'), count: 0, type: 'clap' },
  ] as const;
  return (
    <article className="portal-sample editorial-sample" data-sample="post">
      <SectionShell
        surface="paper"
        title={t('editorialTitle')}
        ghost={t('notes')}
        intro={t('editorialIntro')}
      >
        <Annotation position="end">{t('script')}</Annotation>
      </SectionShell>
      <div className="reading-column">
        <aside className="editorial-callout">
          <h3>{t('tldr')}</h3>
          <p>{t('quote')}</p>
        </aside>
        <nav aria-label={t('toc')}>
          <h3>{t('toc')}</h3>
          <a href="#story-start">{t('notes')}</a>
          <a href="#story-frame">{t('media')}</a>
        </nav>
        <h2 id="story-start">{t('notes')}</h2>
        <p>{t('paragraph1')}</p>
        <blockquote>{t('quote')}</blockquote>
        <p>{t('paragraph2')}</p>
      </div>
      <div id="story-frame">
        <SampleFilm t={t} />
      </div>
      <div className="reading-column">
        <PlanCard
          variant="peach"
          title={t('program')}
          features={[{ label: t('feature1'), included: true }]}
          price={t('price')}
          imageLabel={t('photo')}
          actionLabel={t('buy')}
        />
        <ReactionBar label={t('reaction')} items={reactions} />
        <PillButton variant="outline" icon="arrow" href={`/${locale}/community`}>
          {t('discuss')}
        </PillButton>
      </div>
      <SectionShell surface="paper" title={t('related')}>
        <SampleEpisodes t={t} locale={locale} />
      </SectionShell>
    </article>
  );
}
export function SampleFans({ t, locale }: SampleProps) {
  const common = getCommonMessages(locale);
  return (
    <div className="portal-sample" data-sample="fans">
      <SectionShell surface="paper" title={t('fanTitle')} intro={t('fanIntro')}>
        <SampleStats t={t} />
        <nav className="sample-hub-nav" aria-label={t('fans')}>
          <PillButton variant="outline" href={`/${locale}/fans/videos`}>
            {common.routes.fanVideos}
          </PillButton>
          <PillButton variant="outline" href={`/${locale}/fans/gallery`}>
            {t('gallery')}
          </PillButton>
          <PillButton variant="outline" href={`/${locale}/fans/contests`}>
            {common.routes.contests}
          </PillButton>
          <PillButton variant="outline" href={`/${locale}/fans/leaderboard`}>
            {common.routes.leaderboard}
          </PillButton>
          <PillButton variant="outline" href={`/${locale}/fans/map`}>
            {common.routes.cityMap}
          </PillButton>
        </nav>
      </SectionShell>
      <SectionShell surface="peach" title={common.routes.fanOfMonth} intro={t('memberMonthHint')}>
        <EmptyState title={t('unavailable')} description={t('unavailableDescription')} />
      </SectionShell>
      <SampleCamera t={t} locale={locale} />
      <SectionShell surface="paper" title={t('videos')}>
        <ReelsField label={t('videos')}>
          <FloatingReelCard
            title={t('reelTitle')}
            platform={t('platform')}
            placeholder={t('reel')}
          />
          <FloatingReelCard title={t('reelTitle2')} platform={t('story')} placeholder={t('reel')} />
        </ReelsField>
      </SectionShell>
      <SectionShell surface="olive" title={t('badge')} intro={t('badgeHint')}>
        <div className="design-actions">
          <PillButton variant="cream" icon="plus" href={`/${locale}/account`}>
            {t('join')}
          </PillButton>
          <PillButton variant="outline" icon="arrow" href={`/${locale}/fans/badges`}>
            {t('badges')}
          </PillButton>
          <PillButton variant="outline" icon="arrow" href={`/${locale}/community`}>
            {common.navigation.community}
          </PillButton>
        </div>
      </SectionShell>
    </div>
  );
}
