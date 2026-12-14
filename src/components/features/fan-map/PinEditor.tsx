import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useState } from 'react';

import { PageLink } from '@/components/ui/page-link';
import { project, samePin, zoomAt, type View } from '@/modules/fan-map/atlas';
import { mapLabels } from '@/modules/fan-map/places';
import { roundPin, type FanMapState } from '@/modules/fan-map/schema';

import { leaveDraft, savePin, type PinDraft } from './api';
import { Atlas } from './Atlas';
import { CitySearch } from './CitySearch';
import { HeartPicker } from './HeartPicker';
import styles from './map.module.css';

import type { Locale } from '@/i18n/config';

export function PinEditor({
  state,
  initial,
  initialView,
  locale,
  onSave,
  setBusy,
}: {
  state: FanMapState;
  initial: PinDraft;
  initialView?: View;
  locale: Locale;
  onSave: (next: FanMapState) => void;
  setBusy: (busy: boolean) => void;
}) {
  const t = useTranslations('badges.atlas');
  const [pin, setPin] = useState(initial.pin);
  const [color, setColor] = useState(initial.color);
  const selected = pin && { ...pin, color };
  const [place, setPlace] = useState('');
  const [searchVersion, setSearchVersion] = useState(0);
  const [removing, setRemoving] = useState(false);
  const save = useMutation({
    mutationFn: savePin,
    onMutate: () => setBusy(true),
    onSuccess: onSave,
    onSettled: () => setBusy(false),
  });
  const login = !state.signedIn || save.error?.message === '401';
  const pending = save.isPending;
  const error = save.error?.message;
  const caption = pin ? t('coordinates', { lat: pin.lat, lng: pin.lng }) : t('searchHint');
  const loginHref =
    '/' + locale + '/auth/login?returnTo=' + encodeURIComponent('/' + locale + '/fans?pin=1');
  return (
    <>
      <div className={styles.form} inert={pending || removing}>
        <CitySearch
          locale={locale}
          onSelect={(city) => {
            setPin(roundPin(city));
            setPlace(city.name);
            setSearchVersion((value) => value + 1);
          }}
        />
        <p role="status">{place || caption}</p>
        <Atlas
          locale={locale}
          key={searchVersion}
          labels={(view, size, bounds) =>
            mapLabels(view, size, locale, { pin, bounds }).map((label) => (
              <span
                key={label.x + ',' + label.y}
                className={styles.cityName}
                style={{ left: label.x * 100 + '%', top: label.y * 100 + '%' }}
              >
                {label.name}
              </span>
            ))
          }
          pin={selected}
          initial={pin ? zoomAt(project(pin), 48) : initialView}
          choose={(selection) => {
            setPin(selection);
            setPlace('');
          }}
        />
        <HeartPicker value={color} onChange={setColor} />
      </div>
      <div className={styles.footer}>
        <Dialog.Description>{t('privacy')}</Dialog.Description>
        {error && !login && (
          <p role="alert">
            {error === '429' ? t('limited') : error === '403' ? t('blocked') : t('failed')}
          </p>
        )}
        {login && <p>{t('loginHint')}</p>}
        {removing ? (
          <>
            <strong role="alert">{t('confirm')}</strong>
            <div className={styles.actions}>
              <button type="button" disabled={pending} onClick={() => setRemoving(false)}>
                {t('cancel')}
              </button>
              <button
                type="button"
                data-pin-confirm-remove=""
                className="pill-button pill-button--ink"
                disabled={pending}
                onClick={() => save.mutate(null)}
              >
                {pending ? t('saving') : t('yes')}
              </button>
            </div>
          </>
        ) : (
          <div className={styles.actions}>
            {state.own && !login ? (
              <button
                data-pin-remove=""
                type="button"
                disabled={pending}
                onClick={() => setRemoving(true)}
              >
                <Trash2 size={16} aria-hidden />
                {t('remove')}
              </button>
            ) : (
              <Dialog.Close>{t('cancel')}</Dialog.Close>
            )}
            {login ? (
              <PageLink
                data-pin-login=""
                className="pill-button pill-button--ink"
                href={loginHref}
                onClick={() => leaveDraft({ pin, color })}
              >
                {t('login')}
                <ArrowRight size={17} aria-hidden />
              </PageLink>
            ) : (
              <button
                type="button"
                data-pin-save=""
                className="pill-button pill-button--ink"
                disabled={
                  pending || !pin || (samePin(pin, state.own) && color === state.own?.color)
                }
                onClick={() => save.mutate(selected)}
              >
                {pending ? t('saving') : t('save')}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
