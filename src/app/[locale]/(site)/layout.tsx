import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';

import { SupportBanner } from '@/components/admin/SupportBanner';
import { AnalyticsRuntime } from '@/components/features/AnalyticsRuntime';
import { BadgeRuntime } from '@/components/features/badges/BadgeRuntime';
import { RoomChat } from '@/components/features/chat/RoomChat';
import { DemoNotice } from '@/components/features/DemoNotice';
import { PresentationRuntime } from '@/components/features/presentation/PresentationRuntime';
import { PwaRuntime } from '@/components/features/pwa/PwaRuntime';
import { SafetyLink } from '@/components/features/safety/SafetyLink';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { commonMessages } from '@/i18n/generated-catalogs';
import { loadNamespace } from '@/i18n/messages';
import { canWriteForum } from '@/modules/forum/policy';
import { contentViewer } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { ReactNode } from 'react';

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const selectedLocale = isLocale(locale) ? locale : 'ru';
  const demoTourEnabled = isEnabled('demoTour');
  const [badges, presentation, auth, policy, chat, safety] = await Promise.all([
    loadNamespace(selectedLocale, 'badges'),
    loadNamespace(selectedLocale, 'presentation'),
    loadNamespace(selectedLocale, 'auth'),
    getSitePolicy(),
    loadNamespace(selectedLocale, 'chat'),
    loadNamespace(selectedLocale, 'safety'),
  ]);
  const viewer = (await headers()).get('cookie')?.includes('payload-token')
    ? await contentViewer()
    : null;
  const interestCopy = {
    interestsTitle: auth.interestsTitle,
    interestMusic: auth.interestMusic,
    interestConcerts: auth.interestConcerts,
    interestMerch: auth.interestMerch,
    interestBlog: auth.interestBlog,
    interestCourses: auth.interestCourses,
    interestFanArt: auth.interestFanArt,
    interestDiscussions: auth.interestDiscussions,
  };
  const rewards =
    isLocale(locale) && viewer?.user && isEnabled('fans') ? (
      <NextIntlClientProvider messages={{ badges }}>
        <BadgeRuntime locale={locale} />
      </NextIntlClientProvider>
    ) : null;
  return (
    <>
      {isLocale(locale) && <SupportBanner locale={locale} />}
      {isLocale(locale) && <DemoNotice locale={locale} />}
      {children}
      {isLocale(locale) && policy.features.chat && !policy.maintenanceMode && (
        <NextIntlClientProvider
          messages={{
            chat,
            safety,
          }}
        >
          <RoomChat
            locale={locale}
            questions={policy.features.questions}
            account={policy.features.account}
          />
        </NextIntlClientProvider>
      )}
      <PwaRuntime />
      {isLocale(locale) && (
        <NextIntlClientProvider
          messages={{
            presentation,
            auth: interestCopy,
            localeSwitcher: commonMessages[selectedLocale].localeSwitcher,
          }}
        >
          <PresentationRuntime
            locale={locale}
            demoTour={demoTourEnabled}
            signedIn={Boolean(viewer?.user)}
            canOfferFirstPost={!viewer?.user || canWriteForum(viewer.user)}
          />
        </NextIntlClientProvider>
      )}
      {isLocale(locale) && <AnalyticsRuntime locale={locale} />}
      {isLocale(locale) && <SafetyLink locale={locale} />}
      {rewards}
    </>
  );
}
