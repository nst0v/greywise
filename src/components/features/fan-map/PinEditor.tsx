import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useState } from 'react';

import { PageLink } from '@/components/ui/page-link';
import { samePin, type View } from '@/modules/fan-map/atlas';
import { pinDescriptionLimit, type FanMapState } from '@/modules/fan-map/schema';

import { leaveDraft, savePin, type PinDraft } from './api';
import { HeartPicker } from './HeartPicker';
import styles from './map.module.css';
import { PinLocation } from './PinLocation';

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
  const [description, setDescription] = useState(
    initial.description ?? state.profile?.description ?? '',
  );
  const [showAuthor, setShowAuthor] = useState(
    initial.showAuthor ?? state.profile?.showAuthor ?? true,
  );
  const selected = pin && { ...pin, color };
  const [removing, setRemoving] = useState(false);
  const save = useMutation({
    mutationFn: savePin,
    onMutate: () => setBusy(true),
    onSuccess: onSave,
    onSettled: () => setBusy(false),
  });
  const unchanged =
    samePin(pin, state.own) &&
    color === state.own?.color &&
    description.trim() === state.profile?.description &&
    showAuthor === state.profile?.showAuthor;
  const login = !state.signedIn || save.error?.message === '401';
  const pending = save.isPending;
  const error = save.error?.message;
  const loginHref =
    '/' + locale + '/auth/login?returnTo=' + encodeURIComponent('/' + locale + '/fans?pin=1');
  return (
    <>
      <div className={styles.form} inert={pending || removing}>
        <PinLocation pin={selected} onChange={setPin} locale={locale} initial={initialView} />
        <div className={styles.personal}>
          <HeartPicker value={color} onChange={setColor} />
          {state.profile && (
            <label className={styles.author}>
              <span>
                {t('author')} <bdi data-pin-author="">{state.profile.nickname}</bdi>
              </span>
              <input
                type="checkbox"
                data-pin-credited=""
                checked={showAuthor}
                onChange={(e) => setShowAuthor(e.currentTarget.checked)}
              />
            </label>
          )}
          <label className={styles.note}>
            <span>
              {t('description')} <small>{t('optional')}</small>
            </span>
            <textarea
              data-pin-description=""
              rows={2}
              maxLength={pinDescriptionLimit}
              aria-label={t('description')}
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              placeholder={t('placeholder')}
            />
            <small>
              {description.length} / {pinDescriptionLimit}
            </small>
          </label>
        </div>
      </div>
      <div className={styles.footer}>
        <Dialog.Description>
          {state.profile && showAuthor ? t('creditedPrivacy') : t('privacy')}
        </Dialog.Description>
        {error && !login && (
          <p role="alert">
            {error === '429'
              ? t('limited')
              : error === '403'
                ? t('blocked')
                : error === '422' || error === '400'
                  ? t('rejected')
                  : t('failed')}
          </p>
        )}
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
                onClick={() => save.mutate({ pin: null })}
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
                onClick={() =>
                  leaveDraft({ pin, color, description, showAuthor }, state.profile?.nickname)
                }
              >
                {t('login')}
                <ArrowRight size={17} aria-hidden />
              </PageLink>
            ) : (
              <button
                type="button"
                data-pin-save=""
                className="pill-button pill-button--ink"
                disabled={pending || !pin || unchanged}
                onClick={() =>
                  selected &&
                  save.mutate({ pin: selected, description: description.trim(), showAuthor })
                }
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
