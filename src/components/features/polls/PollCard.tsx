'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowUpRight, Check } from 'lucide-react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';

import styles from './polls.module.css';

import type { Locale } from '@/i18n/config';
import type { PollDisplay } from '@/modules/polls/read';

type Tally = Pick<PollDisplay, 'selected' | 'total' | 'options' | 'winnerId'>;

export function PollCard({
  poll,
  locale,
  archiveHref,
  detail = false,
  compact = false,
}: {
  poll: PollDisplay;
  locale: Locale;
  archiveHref?: string;
  detail?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations('polls');
  const router = useRouter();
  const id = useId();
  const [submitted, setSubmitted] = useState<Tally>();
  const [picked, setPicked] = useState(poll.selected);
  const [closed, setClosed] = useState(!poll.open);
  const [timezone, setTimezone] = useState('UTC');
  const path = `/${locale}/polls/${poll.id}`;
  useEffect(() => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!poll.open) return;
    let timer: ReturnType<typeof setTimeout>;
    function waitForClose() {
      const remaining = Date.parse(poll.endsAt) - Date.now();
      if (remaining <= 0) {
        setClosed(true);
        router.refresh();
      } else timer = setTimeout(waitForClose, Math.min(remaining, 86400000));
    }
    waitForClose();
    return () => clearTimeout(timer);
  }, [poll.open, poll.endsAt, router]);

  const vote = useMutation({
    mutationFn: async (optionId: string): Promise<Tally> => {
      const response = await fetch('/api/polls/vote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pollId: poll.id, optionId, locale }),
      });
      if (response.status === 401)
        router.push(`/${locale}/auth/login?returnTo=${encodeURIComponent(path)}`);
      if (response.status === 409) {
        setClosed(true);
        router.refresh();
      }
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    },
    onSuccess: setSubmitted,
  });
  const result = poll.open ? (submitted ?? poll) : poll;
  const interactive = !closed && poll.canVote;
  const Heading = detail ? 'h1' : compact ? 'h3' : 'h2';
  const date = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(poll.endsAt));
  return (
    <article className={styles.poll}>
      <header className={styles.question}>
        {!compact && (
          <p className={styles.hand}>
            {archiveHref ? t('title') : closed ? t('results') : t('voting')}
          </p>
        )}
        <Heading id={id} className={styles.heading}>
          {detail ? (
            poll.title
          ) : (
            <NextLink prefetch={false} href={path}>
              {poll.title}
              {compact && <ArrowUpRight aria-hidden size={19} />}
            </NextLink>
          )}
        </Heading>
        <p className={styles.meta}>
          <span>{t('total', { count: result.total })}</span>
          <time dateTime={poll.endsAt}>{closed ? t('closed') : t('deadline', { date })}</time>
        </p>
        {poll.result && (
          <NextLink
            className={styles.result}
            prefetch={false}
            href={`/${locale}/journal/${encodeURIComponent(poll.result.slug)}`}
          >
            <span>{t('result')}</span>
            {poll.result.title}
            <ArrowUpRight aria-hidden="true" size={18} />
          </NextLink>
        )}
      </header>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (interactive && picked && picked !== result.selected) vote.mutate(picked);
        }}
      >
        <fieldset aria-labelledby={id} disabled={vote.isPending}>
          {result.options.map((option) => {
            const winner = closed && !poll.open && result.winnerId === option.id;
            const saved = option.id === result.selected;
            const selected = picked === option.id;
            const content = (
              <>
                <span className={styles.label}>
                  {winner && (
                    <span className={styles.verdict}>
                      <Check size={16} aria-hidden="true" /> {t('winner')}
                    </span>
                  )}
                  {option.label}
                  {saved && (
                    <span className={styles.saved}>
                      <Check size={16} aria-hidden="true" />
                      {t('chosen')}
                    </span>
                  )}
                </span>
                <span className={styles.percent}>{option.percent}%</span>
                <span className={styles.track} aria-hidden="true">
                  <span className={styles.bar} style={{ width: `${option.percent}%` }} />
                </span>
              </>
            );
            return interactive ? (
              <label className={styles.row} key={option.id} data-selected={selected || undefined}>
                <input
                  type="radio"
                  name={id}
                  value={option.id}
                  checked={selected}
                  onChange={() => {
                    setPicked(option.id);
                    vote.reset();
                  }}
                />
                {content}
              </label>
            ) : (
              <div
                className={styles.row}
                key={option.id}
                data-winner={winner || undefined}
                data-saved={saved || undefined}
              >
                {content}
              </div>
            );
          })}
        </fieldset>
        <div className={styles.controls}>
          {interactive && (
            <button
              className="pill-button pill-button--outline"
              type="submit"
              disabled={vote.isPending || !picked || result.selected === picked}
            >
              {result.selected ? t('change') : t('vote')}
            </button>
          )}
          {!closed && poll.guest && (
            <NextLink
              className="pill-button pill-button--outline"
              prefetch={false}
              href={`/${locale}/auth/login?returnTo=${encodeURIComponent(path)}`}
            >
              {t('login')}
            </NextLink>
          )}
          {archiveHref && (
            <NextLink className={styles.more} prefetch={false} href={archiveHref}>
              {t('archive')}
              <ArrowUpRight aria-hidden="true" size={18} />
            </NextLink>
          )}
        </div>
        {interactive && (
          <p role="status" className={styles.hint}>
            {vote.isError
              ? vote.error.message === '429'
                ? t('busy')
                : t('failed')
              : vote.isSuccess
                ? t('voted')
                : t('canChange')}
          </p>
        )}
      </form>
    </article>
  );
}
