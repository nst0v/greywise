'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useState } from 'react';

import { Interests } from '@/components/features/auth/preferences';
import { LocaleSwitcher } from '@/components/features/LocaleSwitcher';
import { PillButton } from '@/components/ui/primitives';
import { browserVisitState, interestDestination } from '@/modules/presentation/visits';

import styles from './presentation.module.css';

import type { InstallPrompt } from './PresentationRuntime';
import type { Locale } from '@/i18n/config';

export function PresentationPanels({
  locale,
  signedIn,
  welcome,
  onWelcomeClose,
  step,
  onTourMove,
  firstPost,
  onFirstPostClose,
  install,
  onInstallClose,
}: {
  locale: Locale;
  signedIn: boolean;
  welcome: boolean;
  onWelcomeClose: (interests: string[]) => void;
  step: number | null;
  onTourMove: (step: number | null) => void;
  firstPost: boolean;
  onFirstPostClose: () => void;
  install: InstallPrompt | null;
  onInstallClose: () => void;
}) {
  const t = useTranslations('presentation');
  const [interests, setInterests] = useState(() => browserVisitState().interests);
  const stops = [
    {
      title: t('tourFansTitle'),
      text: t('tourFansText'),
      href: `/${locale}/community`,
      label: t('tourFansLink'),
    },
    {
      title: t('tourVipTitle'),
      text: t('tourVipText'),
      href: `/${locale}/vip`,
      label: t('tourVipLink'),
    },
    {
      title: t('tourShopTitle'),
      text: t('tourShopText'),
      href: `/${locale}/courses`,
      label: t('tourShopLink'),
    },
    {
      title: t('tourAdminTitle'),
      text: t('tourAdminText'),
      href: '/admin',
      label: t('tourAdminLink'),
    },
    { title: t('tourLanguageTitle'), text: t('tourLanguageText') },
  ];
  const stop = step !== null ? stops[step] : undefined;
  const modal = welcome || Boolean(stop);
  const firstPostHref = `/${locale}/${signedIn ? 'community?compose=1' : 'auth/login'}`;
  const title = stop?.title ?? t('welcomeTitle');
  const description = stop?.text ?? t('welcomeIntro');
  function close() {
    if (stop) onTourMove(null);
    else onWelcomeClose(interests);
  }
  return (
    <>
      <Dialog.Root
        open={modal}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} data-presentation-runtime />
          <Dialog.Content
            className={styles.sheet}
            data-presentation-runtime
            aria-describedby="presentation-description"
          >
            {stop && step !== null && (
              <p className={styles.progress} role="status">
                {t('tourProgress', { current: step + 1, total: stops.length })}
              </p>
            )}
            <Dialog.Title className={styles.title}>{title}</Dialog.Title>
            <Dialog.Description id="presentation-description">{description}</Dialog.Description>
            {welcome && !stop && (
              <>
                <Interests value={interests} onChange={setInterests} />
                <p className={styles.note}>{t('welcomeNote')}</p>
                <div className={styles.actions}>
                  <PillButton
                    href={`/${locale}${interestDestination(interests)}`}
                    onClick={() => onWelcomeClose(interests)}
                  >
                    {t('explore')}
                  </PillButton>
                  <PillButton variant="outline" onClick={close}>
                    {t('later')}
                  </PillButton>
                </div>
              </>
            )}
            {stop && step !== null && (
              <>
                {stop.href ? (
                  <PillButton
                    variant="outline"
                    href={stop.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {stop.label}
                  </PillButton>
                ) : (
                  <LocaleSwitcher label={t('tourLanguageTitle')} />
                )}
                <nav className={styles.actions} aria-label={t('tourLabel')}>
                  {step > 0 && (
                    <PillButton variant="outline" onClick={() => onTourMove(step - 1)}>
                      {t('tourBack')}
                    </PillButton>
                  )}
                  <PillButton
                    onClick={() => onTourMove(step === stops.length - 1 ? null : step + 1)}
                  >
                    {step === stops.length - 1 ? t('tourFinish') : t('tourNext')}
                  </PillButton>
                  <button className="text-button" onClick={close} type="button">
                    {t('tourSkip')}
                  </button>
                </nav>
              </>
            )}
            <Dialog.Close className={`icon-button ${styles.close}`} aria-label={t('close')}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {!modal && firstPost && (
        <aside className={styles.nudge} aria-labelledby="presentation-first-post">
          <h2 id="presentation-first-post">{t('firstPostTitle')}</h2>
          <p>{t('firstPostText')}</p>
          <div className={styles.actions}>
            <PillButton
              href={firstPostHref}
              onClick={(event) => {
                onFirstPostClose();
                if (
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                window.location.assign(firstPostHref);
              }}
            >
              {t('firstPostAction')}
            </PillButton>
            <button type="button" className="text-button" onClick={onFirstPostClose}>
              {t('dismiss')}
            </button>
          </div>
        </aside>
      )}
      {!modal && !firstPost && install && (
        <aside className={styles.nudge} aria-labelledby="presentation-install">
          <h2 id="presentation-install">{t('installTitle')}</h2>
          <p>{t('installText')}</p>
          <div className={styles.actions}>
            <PillButton
              onClick={async () => {
                try {
                  await install.prompt();
                  await install.userChoice;
                } catch {
                  // A dismissed or unavailable browser prompt closes the nudge.
                } finally {
                  onInstallClose();
                }
              }}
            >
              {t('install')}
            </PillButton>
            <button type="button" className="text-button" onClick={onInstallClose}>
              {t('dismiss')}
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
