'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { Avatar, PillButton } from '@/components/ui/primitives';
import { ReactionIcon } from '@/components/ui/reaction-icon';
import { isPageHref } from '@/modules/i18n/path';

import { TypedAnswer } from './typed-answer';

import type { FormEvent, ReactNode } from 'react';

export function AudienceChecklist({ legend, items }: { legend: string; items: readonly string[] }) {
  return (
    <fieldset className="audience-checklist">
      <legend>{legend}</legend>
      {items.map((item) => (
        <label key={item}>
          <input type="checkbox" />
          <span className="audience-checklist__marker" aria-hidden="true" />
          <span>{item}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function EpisodeCarousel({
  children,
  label,
  previousLabel,
  nextLabel,
  progressLabel,
}: {
  children: ReactNode;
  label: string;
  previousLabel: string;
  nextLabel: string;
  progressLabel: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(1);
  const [total, setTotal] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    function updateProgress() {
      if (!node) return;
      let nearest = 0;
      let distance = Number.POSITIVE_INFINITY;
      Array.from(node.children).forEach((child, index) => {
        if (!(child instanceof HTMLElement)) return;
        const current = Math.abs(child.offsetLeft - node.offsetLeft - node.scrollLeft);
        if (current < distance) {
          nearest = index;
          distance = current;
        }
      });
      setProgress(node.children.length ? nearest + 1 : 0);
      setTotal(node.children.length);
      setAtStart(node.scrollLeft <= 1);
      setAtEnd(node.scrollLeft + node.clientWidth >= node.scrollWidth - 1);
    }
    updateProgress();
    const observer = new ResizeObserver(updateProgress);
    observer.observe(node);
    node.addEventListener('scroll', updateProgress, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', updateProgress);
    };
  }, [children]);
  function scroll(direction: number) {
    const node = track.current;
    if (!node) return;
    const next = node.children.item(Math.max(0, Math.min(total - 1, progress - 1 + direction)));
    if (!(next instanceof HTMLElement)) return;
    node.scrollTo({
      left: Math.min(node.scrollWidth - node.clientWidth, next.offsetLeft - node.offsetLeft),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }
  return (
    <div className="episode-carousel" aria-label={label} role="group">
      <div className="episode-carousel__track" ref={track}>
        {children}
      </div>
      <div className="carousel-controls">
        <button
          type="button"
          className="carousel-arrow"
          aria-label={previousLabel}
          disabled={atStart}
          onClick={() => scroll(-1)}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M24 16H8m8-8-8 8 8 8" />
          </svg>
        </button>
        <span aria-live="polite">
          {progressLabel}
          <span className="carousel-progress">
            {progress}
            <span aria-hidden="true"> / </span>
            {total}
          </span>
        </span>
        <button
          type="button"
          className="carousel-arrow"
          aria-label={nextLabel}
          disabled={atEnd}
          onClick={() => scroll(1)}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M8 16h16m-8-8 8 8-8 8" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export function ReactionBar({
  label,
  items,
  disabled = false,
}: {
  label: string;
  items: readonly { label: string; count: string | number; type?: 'heart' | 'clap' }[];
  disabled?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="reaction-bar" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          aria-pressed={selected.includes(item.label)}
          disabled={disabled}
          onClick={() =>
            setSelected((current) =>
              current.includes(item.label)
                ? current.filter((value) => value !== item.label)
                : [...current, item.label],
            )
          }
        >
          <ReactionIcon
            type={item.type ?? 'heart'}
            size={23}
            active={selected.includes(item.label)}
          />
          <span>{item.label}</span>
          <span>{item.count}</span>
        </button>
      ))}
    </div>
  );
}

export function ChatFAQ({
  title,
  questions,
  artistName,
  onlineLabel,
  placeholder,
  sendLabel,
  supportHref,
  unavailableLabel,
}: {
  title: string;
  questions: readonly { question: string; answer: string }[];
  artistName: string;
  onlineLabel: string;
  placeholder: string;
  sendLabel: string;
  supportHref?: string;
  unavailableLabel: string;
}) {
  const questionId = useId();
  const [active, setActive] = useState(0);
  const [question, setQuestion] = useState('');
  const current = questions[active];
  function submit(event: FormEvent<HTMLFormElement>) {
    if (!supportHref || !question.trim()) event.preventDefault();
  }
  return (
    <div className="chat-faq">
      <div className="chat-faq__questions">
        <h3>{title}</h3>
        {questions.map((item, index) => (
          <button
            type="button"
            key={item.question}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            {item.question}
          </button>
        ))}
      </div>
      <section className="chat-window surface-paper" aria-label={title}>
        <header>
          <Avatar name={artistName} />
          <div>
            <strong>{artistName}</strong>
            <p>
              <span className="online-dot" aria-hidden="true" />
              {onlineLabel}
            </p>
          </div>
        </header>
        <div className="chat-answer">
          <TypedAnswer answer={current?.answer ?? unavailableLabel} />
        </div>
        <form action={supportHref} method="get" onSubmit={submit}>
          <label className="sr-only" htmlFor={questionId}>
            {placeholder}
          </label>
          <input
            id={questionId}
            name="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={placeholder}
            maxLength={500}
            disabled={!supportHref}
            required
          />
          <button type="submit" disabled={!supportHref || !question.trim()} aria-label={sendLabel}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
              <path d="m4 12 16-8-5 16-4-7-7-1Zm7 1 9-9" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </form>
        {!supportHref && <p className="chat-unavailable">{unavailableLabel}</p>}
      </section>
    </div>
  );
}

export function ViewfinderCTA({
  title,
  intro,
  cameraLabel,
  recordLabel,
  closeLabel,
  errorLabel,
  previewLabel,
  recLabel,
  href,
}: {
  title: string;
  intro: string;
  cameraLabel: string;
  recordLabel: string;
  closeLabel: string;
  errorLabel: string;
  previewLabel: string;
  recLabel: string;
  href?: string;
}) {
  const streamRef = useRef<MediaStream | null>(null);
  const RecordLink = href && isPageHref(href) ? NextLink : 'a';
  const videoRef = useRef<HTMLVideoElement>(null);
  const mounted = useRef(true);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    if (videoRef.current) videoRef.current.srcObject = streamRef.current;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  async function openCamera() {
    setPending(true);
    setError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setSeconds(0);
      setActive(true);
    } catch {
      if (mounted.current) setError(true);
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setSeconds(0);
  }
  const timer = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <section className="viewfinder surface-ink" aria-label={title}>
      <div className="viewfinder__frame">
        <span className="viewfinder__corners" aria-hidden="true" />
        <span className="viewfinder-rec">
          <i aria-hidden="true" />
          {recLabel}
          <time>{timer}</time>
        </span>
        <div className="viewfinder__content">
          <h2>{title}</h2>
          <p>{intro}</p>
          {active ? (
            <>
              <video ref={videoRef} autoPlay muted playsInline aria-label={previewLabel} />
              <p role="status">{previewLabel}</p>
              <PillButton variant="cream" onClick={closeCamera}>
                {closeLabel}
              </PillButton>
            </>
          ) : (
            <PillButton
              variant="cream"
              icon="play"
              onClick={() => {
                void openCamera();
              }}
              disabled={pending}
            >
              {cameraLabel}
            </PillButton>
          )}
          {error && <p role="alert">{errorLabel}</p>}
          {href ? (
            <RecordLink href={href} aria-label={recordLabel} className="record-button">
              <span />
            </RecordLink>
          ) : (
            <button type="button" aria-label={recordLabel} className="record-button" disabled>
              <span />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
