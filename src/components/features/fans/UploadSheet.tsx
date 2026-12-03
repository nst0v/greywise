'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { fanCities } from '@/modules/fan-creations/cities';
import { fanRequest, uploadFanFile } from '@/modules/fan-uploads/client';

import styles from './fans.module.css';
import { fanErrors } from './labels';

import type { Locale } from '@/i18n/config';

export function UploadSheet({
  locale,
  file: initialFile,
  trim,
  onClose,
}: {
  locale: Locale;
  file?: File;
  trim?: { start: number; end: number };
  onClose(): void;
}) {
  const t = useTranslations('fans');
  const cache = useQueryClient();
  const choices = useInfiniteQuery({
    queryKey: ['fans', 'options', locale],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fanRequest<{
        choices: Record<string, { id: number; title: string }[]>;
        nextPage: number | null;
      }>(`options?locale=${locale}&page=${pageParam}`),
    getNextPageParam: (last) => last.nextPage ?? undefined,
  });
  const [step, setStep] = useState(initialFile ? 2 : 1);
  const [file, setFile] = useState<File | undefined>(initialFile);
  const [mode, setMode] = useState<'file' | 'text' | 'link'>('file');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const sessionId = useRef<number | undefined>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState(false);
  const [summary, setSummary] = useState('');
  const [cityOptIn, setCityOptIn] = useState(false);
  useEffect(() => () => controller.current?.abort(), []);
  const submit = useMutation({
    mutationFn: async () => {
      const values = new FormData(form.current ?? undefined);
      if (!values.get('rightsConfirmed') || values.get('isAdult')) throw new Error('validation');
      controller.current = new AbortController();
      if (mode === 'file' && file && !sessionId.current)
        sessionId.current = await uploadFanFile(file, controller.current.signal, setProgress);
      const optionalId = (name: string) =>
        values.get(name) ? Number(values.get(name)) : undefined;
      await fanRequest('submit', {
        ...(sessionId.current ? { sessionId: sessionId.current } : {}),
        kind:
          mode === 'text'
            ? 'text'
            : mode === 'link'
              ? 'link'
              : file?.type.startsWith('video/')
                ? 'video'
                : 'image',
        source: mode === 'file' && file === initialFile && initialFile ? 'fanCam' : 'upload',
        ...(mode === 'text' ? { textBody: values.get('textBody') } : {}),
        ...(mode === 'link' ? { externalUrl: values.get('externalUrl') } : {}),
        caption: values.get('caption'),
        tags: String(values.get('tags') ?? '')
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        language: values.get('language'),
        rightsConfirmed: true,
        isAdult: false,
        shareAttribution: Boolean(values.get('shareAttribution')),
        cityOptIn: Boolean(values.get('cityOptIn')),
        city: String(values.get('city') ?? '') || undefined,
        linkedEvent: optionalId('linkedEvent'),
        linkedTrack: optionalId('linkedTrack'),
        contest: optionalId('contest'),
        ...(trim ? { trimStart: trim.start, trimEnd: trim.end } : {}),
      });
    },
    onSuccess: async () => {
      setSent(true);
      await cache.invalidateQueries({ queryKey: ['fans'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'unavailable'),
  });
  const next = () => {
    const current = form.current;
    if (!current?.reportValidity()) return;
    if (step === 1 && mode === 'file' && !file) {
      setError('validation');
      return;
    }
    if (file && file.size > (file.type.startsWith('video/') ? 100 : 10) * 1024 * 1024) {
      setError('validation');
      return;
    }
    setError('');
    if (step === 2) {
      const values = new FormData(current);
      setSummary(
        [values.get('caption'), values.get('textBody'), values.get('externalUrl')]
          .filter(Boolean)
          .join('\n'),
      );
    }
    setStep(step + 1);
  };
  const modes = [
    { value: 'file', label: t('file') },
    { value: 'link', label: t('link') },
    { value: 'text', label: t('body') },
  ] as const;
  const links = [
    { name: 'linkedEvent', label: t('event') },
    { name: 'linkedTrack', label: t('track') },
    { name: 'contest', label: t('contestId') },
  ];
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="brand-overlay" />
        <Dialog.Content className={`brand-dialog brand-dialog--sheet ${styles.sheet}`}>
          <Dialog.Title>{t('upload')}</Dialog.Title>
          <Dialog.Description>{t('privacy')}</Dialog.Description>
          <Dialog.Close className="pill-button pill-button--outline">{t('close')}</Dialog.Close>
          {sent ? (
            <div role="status">
              <p>{t('sent')}</p>
              <PillButton href={`/${locale}/fans/mine`}>{t('mine')}</PillButton>
            </div>
          ) : (
            <form
              ref={form}
              onSubmit={(event) => {
                event.preventDefault();
                setError('');
                submit.mutate();
              }}
            >
              <p aria-live="polite">{t('step', { step })}</p>
              <fieldset hidden={step !== 1} disabled={step !== 1} className={styles.fields}>
                <legend>{t('choose')}</legend>
                <div className={styles.actions}>
                  {modes.map(({ value, label }) => (
                    <PillButton
                      key={value}
                      variant={mode === value ? 'ink' : 'outline'}
                      onClick={() => {
                        setMode(value);
                        setFile(undefined);
                        sessionId.current = undefined;
                      }}
                    >
                      {label}
                    </PillButton>
                  ))}
                </div>
                {mode === 'file' && (
                  <label>
                    {t('file')}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime"
                      onChange={(event) => {
                        setFile(event.target.files?.[0]);
                        sessionId.current = undefined;
                      }}
                    />
                  </label>
                )}
                <small>{t('limits')}</small>
              </fieldset>
              <fieldset hidden={step !== 2} className={styles.fields}>
                <legend>{t('describe')}</legend>
                {mode === 'text' && (
                  <label>
                    {t('body')}
                    <textarea name="textBody" maxLength={3000} required={step === 2} />
                  </label>
                )}
                {mode === 'link' && (
                  <label>
                    {t('link')}
                    <input name="externalUrl" type="url" maxLength={500} required={step === 2} />
                  </label>
                )}
                <label>
                  {t('caption')}
                  <textarea name="caption" maxLength={300} />
                </label>
                <label>
                  {t('tags')}
                  <input name="tags" maxLength={160} />
                </label>
                <label>
                  {t('language')}
                  <select name="language" defaultValue={locale}>
                    <option value="ru">{t('ru')}</option>
                    <option value="uk">{t('uk')}</option>
                  </select>
                </label>
                <label>
                  {t('city')}
                  <select name="city" required={step === 2 && cityOptIn}>
                    <option value="">{t('all')}</option>
                    {fanCities.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city[locale]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.check}>
                  <input
                    name="cityOptIn"
                    type="checkbox"
                    checked={cityOptIn}
                    onChange={(event) => setCityOptIn(event.target.checked)}
                  />
                  {t('cityOptIn')}
                </label>
                <small>{t('cityNotice')}</small>
                {choices.isError && <p role="alert">{t('error')}</p>}
                {links.map(({ name, label }) => (
                  <label key={name}>
                    {label}
                    <select name={name}>
                      <option value="">{t('notLinked')}</option>
                      {choices.data?.pages
                        .flatMap((page) => page.choices[name] ?? [])
                        .map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.title}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
                {choices.hasNextPage && (
                  <PillButton
                    onClick={() => void choices.fetchNextPage()}
                    disabled={choices.isFetchingNextPage}
                  >
                    {t('more')}
                  </PillButton>
                )}
              </fieldset>
              <fieldset hidden={step !== 3} className={styles.fields}>
                <legend>{t('confirm')}</legend>
                <p>{file?.name}</p>
                <p className={styles.summary}>{summary}</p>
                <label className={styles.check}>
                  <input name="shareAttribution" type="checkbox" />
                  {t('shareAttribution')}
                </label>
                <label className={styles.check}>
                  <input name="rightsConfirmed" type="checkbox" required={step === 3} />
                  {t('rights')}
                </label>
                <label className={styles.check}>
                  <input name="isAdult" type="checkbox" />
                  {t('adult')}
                </label>
                <small>{t('adultBlocked')}</small>
              </fieldset>
              {error && <p role="alert">{fanErrors(t)[error] ?? t('error')}</p>}
              {submit.isPending && (
                <>
                  <progress
                    value={progress}
                    max={100}
                    aria-label={t('uploading', { percent: progress })}
                  />
                  <p role="status">{t('uploading', { percent: progress })}</p>
                  <PillButton variant="outline" onClick={() => controller.current?.abort()}>
                    {t('pause')}
                  </PillButton>
                </>
              )}
              <div className={styles.actions}>
                {step > 1 && (
                  <PillButton
                    disabled={submit.isPending}
                    variant="outline"
                    onClick={() => setStep(step - 1)}
                  >
                    {t('back')}
                  </PillButton>
                )}
                {step < 3 ? (
                  <PillButton onClick={next}>{t('next')}</PillButton>
                ) : (
                  <PillButton type="submit" disabled={submit.isPending}>
                    {error === 'paused' || error === 'connection' ? t('resume') : t('send')}
                  </PillButton>
                )}
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
