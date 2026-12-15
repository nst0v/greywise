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

import { useSmoothScroll } from './use-smooth-scroll';

import type { Locale } from '@/i18n/config';

const Panels = dynamic(() =>
  import('./PresentationPanels').then((module) => module.PresentationPanels),
);

// Check the short side in either orientation and exclude narrow desktop windows.
const phoneScreen =
  '(pointer: coarse) and (hover: none) and (width < 64rem) and ((width < 37.5rem) or (height < 37.5rem))';

export type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function PresentationRuntime({ locale, demoTour }: { locale: Locale; demoTour: boolean }) {
  const pathname = usePathname();
  useSmoothScroll(pathname);
  const router = useRouter();
  const counted = useRef(false);
  const [welcome, setWelcome] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [installEligible, setInstallEligible] = useState(false);
  const [phone, setPhone] = useState(false);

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
    setWelcome(
      home &&
        new URLSearchParams(location.search).get('interests') === '1' &&
        requestedStep === null,
    );
    if (requestedStep === 0 && pathname !== `/${locale}/fans`)
      router.replace(`/${locale}/fans?tour=1`);
  }, [demoTour, locale, pathname, router]);

  useEffect(() => {
    const screen = window.matchMedia(phoneScreen);
    const updatePhone = () => setPhone(screen.matches);
    updatePhone();
    screen.addEventListener('change', updatePhone);
    const restoreTour = () =>
      setStep(demoTour ? tourStep(new URLSearchParams(location.search).get('tour')) : null);
    const beforeInstall = (event: Event) => {
      if (!('prompt' in event) || !('userChoice' in event)) return;
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    const installed = () => {
      setInstallEligible(false);
      setInstall(null);
      saveVisitState({ ...browserVisitState(), installDismissed: true });
    };
    window.addEventListener('popstate', restoreTour);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    return () => {
      screen.removeEventListener('change', updatePhone);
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

  const offer = !welcome && step === null && phone && installEligible ? install : null;
  if (!welcome && step === null && !offer) return null;
  return (
    <div data-presentation-runtime>
      <Panels
        locale={locale}
        welcome={welcome}
        onWelcomeClose={(interests) => {
          saveVisitState({ ...browserVisitState(), welcomed: true, interests });
          setWelcome(false);
        }}
        step={step}
        onTourMove={moveTour}
        install={offer}
        onInstallClose={() => {
          saveVisitState({ ...browserVisitState(), installDismissed: true });
          setInstallEligible(false);
          setInstall(null);
        }}
      />
    </div>
  );
}
