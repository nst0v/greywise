'use client';

import { CheckCheck, RotateCcw, Send } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { Avatar, PillButton } from '@/components/ui/primitives';

import { reducedTyping, TypedAnswer } from './typed-answer';

import type { ContentCopy } from '@/modules/public-content/copy';

type ChatProps = {
  title: string;
  artistName: string;
  questions: readonly { question: string; answer: string }[];
  copy: Pick<ContentCopy, 'faqChat'>;
  askHref?: string;
  unavailableLabel?: string;
};

type Conversation = { history: number[]; selected: number; typing: number | null };
const initial: Conversation = { history: [], selected: -1, typing: null };

function PaperPlane() {
  return (
    <svg
      className="chat-flight"
      viewBox="0 0 280 108"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M4 78c36 17 75 4 99-21 27-29 1-47-10-25-10-20-32-6-21 16 24 47 103 47 143-7"
        strokeDasharray="4 6"
        strokeWidth="1.6"
      />
      <path
        d="m219 32 54-23-18 50-13-15-9 10 1-15-15-7Zm15 7 39-30-31 35m-9 10 5-15"
        strokeWidth="2"
      />
    </svg>
  );
}

export function ChatFAQ({
  title,
  artistName,
  questions,
  copy,
  askHref,
  unavailableLabel,
}: ChatProps) {
  const heading = useId();
  const logId = useId();
  const section = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const [conversation, setConversation] = useState(initial);
  const { history, selected, typing } = conversation;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(Boolean(entries.at(-1)?.isIntersecting)),
      {
        rootMargin: '-96px 0px -96px',
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const viewport = log.current;
    const turn = viewport?.querySelector<HTMLElement>('[data-selected]');
    if (!viewport || !turn) return;
    // Keep the start of a long reply readable. Only move the message pane.
    const follow = () => {
      viewport.scrollTop = Math.min(turn.offsetTop, viewport.scrollHeight - viewport.clientHeight);
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(turn);
    return () => observer.disconnect();
  }, [conversation]);

  const finish = useCallback(
    (skip: boolean) => {
      setConversation((current) => {
        const parts = questions[current.selected]?.answer.split('\n\n') ?? [];
        const next = (current.typing ?? 0) + 1;
        return { ...current, typing: !skip && next < parts.length ? next : null };
      });
    },
    [questions],
  );

  function ask(index: number) {
    const instant = window.matchMedia(reducedTyping).matches;
    setConversation((current) => {
      const asked = current.history.includes(index);
      return {
        history: asked ? current.history : [...current.history, index],
        selected: index,
        typing: instant || asked ? null : 0,
      };
    });
    log.current?.parentElement?.scrollIntoView({
      block: 'nearest',
      behavior: instant ? 'instant' : 'smooth',
    });
  }

  if (!questions.length) return null;
  return (
    <section
      ref={section}
      className="section-shell surface-olive chat-faq"
      aria-labelledby={heading}
      data-visible={visible || undefined}
    >
      <div className="section-shell__inner">
        <h2 className="brand-title" id={heading}>
          {title}
        </h2>
        <div className="chat-window surface-paper">
          <header>
            <span aria-hidden="true">
              <Avatar name={artistName} />
            </span>
            <div>
              <strong>{artistName}</strong>
              <p data-typing={typing !== null || undefined}>
                {typing === null ? copy.faqChat.status : copy.faqChat.typing}
              </p>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                className="chat-reset"
                aria-label={copy.faqChat.reset}
                title={copy.faqChat.reset}
                onClick={() => {
                  setConversation(initial);
                  first.current?.focus({ preventScroll: true });
                }}
              >
                <RotateCcw aria-hidden size={19} />
              </button>
            )}
          </header>
          <div
            className="chat-history"
            role="log"
            id={logId}
            aria-label={copy.faqChat.history}
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Allow keyboard scrolling through earlier replies.
            tabIndex={0}
            ref={log}
          >
            {!history.length && <PaperPlane />}
            <p className="chat-bubble chat-greeting">{copy.faqChat.greeting}</p>
            {history.map((index) => {
              const item = questions[index];
              if (!item) return null;
              const active = selected === index;
              const pending = active ? typing : null;
              const parts = item.answer.split('\n\n');
              return (
                <div key={index} className="chat-turn" data-selected={active || undefined}>
                  <p className="chat-bubble chat-outgoing">
                    <span className="sr-only">{copy.faqChat.you} </span>
                    {item.question}
                  </p>
                  <span className="sr-only" data-chat-answer-accessible>
                    {item.answer}
                  </span>
                  <div className="chat-answer" aria-hidden="true">
                    {parts
                      .slice(0, pending === null ? undefined : pending + 1)
                      .map((part, partIndex) => (
                        <p className="chat-bubble" key={partIndex}>
                          {pending === partIndex ? (
                            <TypedAnswer text={part} onFinish={finish} />
                          ) : (
                            <span data-chat-answer-visual>{part}</span>
                          )}
                        </p>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="chat-faq__questions">
          {questions.map(({ question }, index) => {
            const asked = history.includes(index);
            return (
              <button
                type="button"
                ref={index === 0 ? first : undefined}
                key={index}
                aria-controls={logId}
                aria-pressed={selected === index}
                data-asked={asked || undefined}
                onClick={() => ask(index)}
              >
                <span>{question}</span>
                {asked ? <CheckCheck size={18} aria-hidden /> : <Send size={16} aria-hidden />}
              </button>
            );
          })}
        </div>
        {askHref ? (
          <PillButton className="chat-faq__ask" variant="cream" href={askHref} icon="arrow">
            {copy.faqChat.ask}
          </PillButton>
        ) : unavailableLabel ? (
          <p className="chat-faq__ask">{unavailableLabel}</p>
        ) : null}
      </div>
    </section>
  );
}
