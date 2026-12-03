'use client';

import { FlipHorizontal2, RefreshCw, Square, Video, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import {
  cameraFailure,
  recordingLimitSeconds,
  recordingMimeType,
  recordingSeconds,
  validTrim,
} from '@/modules/fan-cam/capture';

import styles from './fan-cam.module.css';

import type { Locale } from '@/i18n/config';
import type { CameraFailure } from '@/modules/fan-cam/capture';

const promptKeys = ['promptNone', 'promptCity', 'promptSong', 'promptMemory'] as const;

type Phase = 'idle' | 'opening' | 'ready' | 'countdown' | 'recording' | 'preview' | 'error';
export type FanCamTrim = { start: number; end: number };

export function FanCam({
  locale,
  onConfirm,
  onCancel,
}: {
  locale: Locale;
  onConfirm: (file: File, trim?: FanCamTrim) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations('fanCam');
  const prompts = {
    promptNone: t('promptNone'),
    promptCity: t('promptCity'),
    promptSong: t('promptSong'),
    promptMemory: t('promptMemory'),
  };
  const failures = {
    denied: t('failures.denied'),
    missing: t('failures.missing'),
    busy: t('failures.busy'),
    unsupported: t('failures.unsupported'),
    failed: t('failures.failed'),
  };
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);
  const durationRef = useRef(0);
  const previewRef = useRef<string | null>(null);
  const mounted = useRef(true);
  const requestId = useRef(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [failure, setFailure] = useState<CameraFailure | null>(null);
  const [consent, setConsent] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [countdown, setCountdown] = useState(3);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [fileError, setFileError] = useState(false);
  const [prompt, setPrompt] = useState('promptNone');

  function clearRecordingTimers() {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (clockRef.current) clearInterval(clockRef.current);
    if (countdownRef.current) clearTimeout(countdownRef.current);
    timerRef.current = null;
    clockRef.current = null;
    countdownRef.current = null;
  }
  function releaseCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }
  function stopRecording() {
    durationRef.current = recordingSeconds(startedAt.current, performance.now());
    clearRecordingTimers();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }
  useEffect(() => {
    mounted.current = true;
    const stopWhenHidden = () => {
      if (document.hidden && recorderRef.current?.state === 'recording') {
        durationRef.current = recordingSeconds(startedAt.current, performance.now());
        recorderRef.current.stop();
      }
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      mounted.current = false;
      requestId.current += 1;
      clearRecordingTimers();
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      releaseCamera();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      document.removeEventListener('visibilitychange', stopWhenHidden);
    };
  }, []);
  useEffect(() => {
    if (phase === 'ready' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [phase]);

  async function openCamera(nextFacing = facing) {
    if (!consent) {
      setPhase('idle');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setFailure('unsupported');
      setPhase('error');
      return;
    }
    clearRecordingTimers();
    releaseCamera();
    const currentRequest = ++requestId.current;
    setFailure(null);
    setPhase('opening');
    setFacing(nextFacing);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 720 },
          height: { ideal: 1280 },
          aspectRatio: { ideal: 9 / 16 },
        },
      });
      if (!mounted.current || currentRequest !== requestId.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setPhase('ready');
    } catch (error) {
      if (!mounted.current || currentRequest !== requestId.current) return;
      setFailure(cameraFailure(error));
      setPhase('error');
    }
  }

  function showPreview(nextFile: File, knownDuration = 0) {
    releaseCamera();
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(nextFile);
    previewRef.current = url;
    setFile(nextFile);
    setPreviewUrl(url);
    setDuration(knownDuration);
    setStart(0);
    setEnd(Math.min(knownDuration, recordingLimitSeconds));
    setPhase('preview');
  }

  function beginRecording() {
    const stream = streamRef.current;
    if (!stream || !mounted.current) return;
    try {
      const mimeType = recordingMimeType((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      let failed = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        failed = true;
        clearRecordingTimers();
        releaseCamera();
        if (mounted.current) {
          setFailure('failed');
          setPhase('error');
        }
      };
      recorder.onstop = () => {
        clearRecordingTimers();
        recorderRef.current = null;
        releaseCamera();
        if (!mounted.current || failed) return;
        const type = recorder.mimeType || chunks[0]?.type || 'video/mp4';
        const blob = new Blob(chunks, { type });
        if (!blob.size) {
          setFailure('failed');
          setPhase('error');
          return;
        }
        const extension = type.includes('mp4') ? 'mp4' : 'webm';
        showPreview(
          new File([blob], `fan-cam-${Date.now()}.${extension}`, { type }),
          durationRef.current || recordingSeconds(startedAt.current, performance.now()),
        );
      };
      recorder.start(250);
      startedAt.current = performance.now();
      durationRef.current = 0;
      setSeconds(0);
      setPhase('recording');
      clockRef.current = setInterval(
        () => setSeconds(Math.floor(recordingSeconds(startedAt.current, performance.now()))),
        200,
      );
      timerRef.current = setTimeout(stopRecording, recordingLimitSeconds * 1000);
    } catch {
      releaseCamera();
      setFailure('failed');
      setPhase('error');
    }
  }

  function beginCountdown() {
    setPhase('countdown');
    setCountdown(3);
    let remaining = 3;
    const tick = () => {
      remaining -= 1;
      if (!mounted.current) return;
      if (remaining === 0) beginRecording();
      else {
        setCountdown(remaining);
        countdownRef.current = setTimeout(tick, 1000);
      }
    };
    countdownRef.current = setTimeout(tick, 1000);
  }
  function close() {
    requestId.current += 1;
    stopRecording();
    releaseCamera();
    onCancel?.();
  }
  const hasCamera = ['ready', 'recording', 'countdown'].includes(phase);
  const trimIsValid = validTrim(start, end, duration);
  const timer = `00:${String(seconds).padStart(2, '0')}`;
  return (
    <section className={styles.cam} lang={locale} aria-labelledby="fan-cam-title">
      <header className={styles.header}>
        <h2 id="fan-cam-title">{t('title')}</h2>
        {onCancel && (
          <button
            type="button"
            className={styles.iconButton}
            onClick={close}
            aria-label={t('cancel')}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </header>
      <p>{t('intro')}</p>
      <div className={styles.frame}>
        <span className={styles.corners} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        {hasCamera && (
          <video
            ref={videoRef}
            className={mirrored ? styles.mirror : undefined}
            autoPlay
            muted
            playsInline
            aria-label={t('ready')}
          />
        )}
        {phase === 'preview' && previewUrl && (
          <video
            key={previewUrl}
            ref={videoRef}
            src={previewUrl}
            controls
            playsInline
            preload="metadata"
            aria-label={t('preview')}
            onLoadedMetadata={(event) => {
              if (duration > 0) return;
              const actual = event.currentTarget.duration;
              if (Number.isFinite(actual) && actual > 0) {
                setDuration(actual);
                setEnd(Math.min(actual, recordingLimitSeconds));
              } else {
                setFileError(true);
              }
            }}
            onTimeUpdate={(event) => {
              if (event.currentTarget.currentTime >= end) event.currentTarget.pause();
            }}
            onError={() => setFileError(true)}
          >
            <track kind="captions" />
          </video>
        )}
        {!hasCamera && phase !== 'preview' && (
          <div className={styles.placeholder}>
            <Video aria-hidden="true" />
            <p>{phase === 'opening' ? t('opening') : t('privacy')}</p>
          </div>
        )}
        {phase === 'recording' && (
          <span className={styles.rec}>
            <i aria-hidden="true" />
            {t('rec')} <time>{timer}</time>
          </span>
        )}
        {phase === 'countdown' && (
          <span
            className={styles.countdown}
            role="status"
            aria-label={t('countdown', { seconds: countdown })}
          >
            {countdown}
          </span>
        )}
        {prompt !== 'promptNone' && phase !== 'preview' && (
          <p className={styles.prompt}>{prompts[prompt as keyof typeof prompts]}</p>
        )}
      </div>
      <div className={styles.status} aria-live="polite">
        {phase === 'ready' && t('ready')}
        {phase === 'recording' && t('recording')}
        {phase === 'preview' && t('preview')}
      </div>
      {failure && <p role="alert">{failures[failure]}</p>}
      {fileError && <p role="alert">{t('fileError')}</p>}
      {phase === 'preview' ? (
        <>
          <p>{t('soundNotice')}</p>
          <fieldset className={styles.trim}>
            <legend>{t('trim')}</legend>
            <label>
              {t('trimStart')}
              <input
                type="number"
                min="0"
                max={duration}
                step="0.1"
                value={start}
                onChange={(event) => setStart(Number(event.target.value))}
              />
            </label>
            <label>
              {t('trimEnd')}
              <input
                type="number"
                min="0"
                max={duration}
                step="0.1"
                value={Number(end.toFixed(1))}
                onChange={(event) => setEnd(Number(event.target.value))}
              />
            </label>
          </fieldset>
          {!trimIsValid && <p role="alert">{t('trimError')}</p>}
          <div className={styles.actions}>
            <PillButton
              variant="cream"
              disabled={!trimIsValid}
              onClick={() => {
                if (!videoRef.current) return;
                videoRef.current.currentTime = start;
                void videoRef.current.play().catch(() => setFileError(true));
              }}
            >
              {t('trimPreview')}
            </PillButton>
            <PillButton
              variant="cream"
              onClick={() => {
                setFileError(false);
                void openCamera();
              }}
            >
              {t('retake')}
            </PillButton>
            <PillButton
              variant="cream"
              disabled={!trimIsValid || fileError}
              onClick={() => {
                if (file && trimIsValid) onConfirm(file, { start, end });
              }}
            >
              {t('confirm')}
            </PillButton>
          </div>
        </>
      ) : (
        <>
          {!consent && (
            <label className={styles.consent}>
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
              {t('consent')}
            </label>
          )}
          {hasCamera ? (
            <>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.iconButton}
                  disabled={phase !== 'ready'}
                  aria-label={t('flip')}
                  onClick={() => {
                    void openCamera(facing === 'user' ? 'environment' : 'user');
                  }}
                >
                  <RefreshCw aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.recordButton}
                  disabled={phase === 'countdown'}
                  aria-label={phase === 'recording' ? t('stop') : t('record')}
                  onClick={phase === 'recording' ? stopRecording : beginCountdown}
                >
                  {phase === 'recording' ? (
                    <Square aria-hidden="true" />
                  ) : (
                    <span aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={t('mirror')}
                  aria-pressed={mirrored}
                  onClick={() => setMirrored(!mirrored)}
                >
                  <FlipHorizontal2 aria-hidden="true" />
                </button>
              </div>
              <p className={styles.hint}>{t('mirrorHint')}</p>
            </>
          ) : (
            <PillButton
              variant="cream"
              disabled={!consent || phase === 'opening'}
              onClick={() => {
                void openCamera();
              }}
            >
              {phase === 'opening' ? t('opening') : t('open')}
            </PillButton>
          )}
          <label className={styles.select}>
            {t('promptLabel')}
            <select
              value={prompt}
              disabled={phase === 'recording' || phase === 'countdown'}
              onChange={(event) => setPrompt(event.target.value)}
            >
              {promptKeys.map((key) => (
                <option key={key} value={key}>
                  {prompts[key]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {!hasCamera && phase !== 'opening' && (
        <label className={styles.file}>
          {t('choose')}
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            capture="user"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              event.target.value = '';
              if (!selected) return;
              if (
                !selected.type.startsWith('video/') ||
                selected.size > 100 * 1024 * 1024 ||
                !selected.size
              ) {
                setFileError(true);
                return;
              }
              setFileError(false);
              setFailure(null);
              showPreview(selected);
            }}
          />
        </label>
      )}
    </section>
  );
}
