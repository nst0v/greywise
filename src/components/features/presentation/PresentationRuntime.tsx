'use client';

import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import {
  browserVisitState,
  recordVisit,
  saveVisitState,
  tourRoutes,
  tourStep,
} from '@/modules/presentation/visits';

import type { Locale } from '@/i18n/config';

const Panels = dynamic(() =>
  import('./PresentationPanels').then((module) => module.PresentationPanels),
);

export type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function PresentationRuntime({
  locale,
  demoTour,
  signedIn,
  canOfferFirstPost,
}: {
  locale: Locale;
  demoTour: boolean;
  signedIn: boolean;
  canOfferFirstPost: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const counted = useRef(false);
  const [welcome, setWelcome] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [firstPost, setFirstPost] = useState(false);
  const [installEligible, setInstallEligible] = useState(false);

  useEffect(() => {
    if (!counted.current) {
      const state = recordVisit(browserVisitState(), Date.now());
      saveVisitState(state);
      counted.current = true;
      setInstallEligible(state.visits >= 3 && !state.installDismissed);
    }
    const requestedStep = demoTour
      ? tourStep(new URLSearchParams(location.search).get('tour'))
      : null;
    setStep(requestedStep);
    const home = pathname === `/${locale}` || pathname === `/${locale}/`;
    const state = browserVisitState();
    setWelcome(
      home &&
        new URLSearchParams(location.search).get('interests') === '1' &&
        requestedStep === null,
    );
    setFirstPost(
      pathname === `/${locale}/community` &&
        canOfferFirstPost &&
        !state.firstPostDismissed &&
        requestedStep === null &&
        new URLSearchParams(location.search).get('compose') !== '1',
    );
    if (requestedStep === 0 && pathname !== `/${locale}/fans`)
      router.replace(`/${locale}/fans?tour=1`);
  }, [canOfferFirstPost, demoTour, locale, pathname, router]);

  useEffect(() => {
    const restoreTour = () =>
      setStep(demoTour ? tourStep(new URLSearchParams(location.search).get('tour')) : null);
    const beforeInstall = (event: Event) => {
      if (!('prompt' in event) || !('userChoice' in event)) return;
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    const installed = () => {
      setInstall(null);
      saveVisitState({ ...browserVisitState(), installDismissed: true });
    };
    window.addEventListener('popstate', restoreTour);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('popstate', restoreTour);
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', installed);
    };
  }, [demoTour]);

  function moveTour(next: number | null) {
    setStep(next);
    if (next === null) {
      const url = new URL(location.href);
      url.searchParams.delete('tour');
      router.replace(url.pathname + url.search + url.hash, { scroll: false });
      return;
    }
    router.push(`/${locale}${tourRoutes[next] ?? ''}?tour=${next + 1}`);
  }

  if (!welcome && step === null && !firstPost && !(install && installEligible)) return null;
  return (
    <div data-presentation-runtime>
      <Panels
        locale={locale}
        signedIn={signedIn}
        welcome={welcome}
        onWelcomeClose={(interests) => {
          saveVisitState({ ...browserVisitState(), welcomed: true, interests });
          setWelcome(false);
        }}
        step={step}
        onTourMove={moveTour}
        firstPost={firstPost}
        onFirstPostClose={() => {
          saveVisitState({ ...browserVisitState(), firstPostDismissed: true });
          setFirstPost(false);
        }}
        install={!welcome && step === null && installEligible ? install : null}
        onInstallClose={() => {
          saveVisitState({ ...browserVisitState(), installDismissed: true });
          setInstall(null);
        }}
      />
    </div>
  );
}
