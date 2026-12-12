'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowUp, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { RulesAcceptance } from '@/components/features/safety/tools';
import {
  chatTextLength,
  type ChatEntry,
  type ChatHistory,
  type ChatSend,
} from '@/modules/chat/model';

import styles from './chat.module.css';
import { chatRequest } from './use-chat';

import type { ChatDraft } from './session';
import type { Locale } from '@/i18n/config';
import type { RefObject } from 'react';

type Props = {
  locale: Locale;
  viewer: ChatHistory['viewer'];
  account: boolean;
  field: RefObject<HTMLTextAreaElement | null>;
  draft: ChatDraft;
  quote?: ChatEntry;
  onDraft: (draft: ChatDraft) => void;
  onSent: (key: string) => void;
  refresh: () => Promise<void>;
  close: () => void;
};

export function Composer({
  locale,
  viewer,
  account,
  field,
  draft,
  quote,
  onDraft,
  onSent,
  refresh,
  close,
}: Props) {
  const t = useTranslations('chat');
  const pathname = usePathname();
  const returnTo = pathname.startsWith(`/${locale}/auth/`) ? `/${locale}` : pathname;
  const send = useMutation({
    networkMode: 'always',
    mutationFn: (input: ChatSend) => chatRequest<{ pending: boolean }>('/api/chat', input),
    onSuccess: async (_result, data) => {
      onSent(data.clientKey);
      await refresh();
    },
    onError: (error) => {
      if (error.message === 'credentials' || error.message === 'forbidden') void refresh();
    },
  });
  const author = viewer.id;
  if (!author)
    return account ? (
      <Link
        className={styles.login}
        onClick={close}
        prefetch={false}
        href={`/${locale}/auth/login?returnTo=${encodeURIComponent(returnTo)}`}
      >
        {t('login')}
      </Link>
    ) : null;
  if (!viewer.canPost) return <p className={styles.status}>{t('muted')}</p>;
  const ruleError = send.error?.message === 'rulesRequired';
  const unavailable = Boolean(draft.replyTo && !quote);
  function edit(value: ChatDraft) {
    send.reset();
    onDraft(value);
  }
  return (
    <div className={styles.composer}>
      {ruleError && <RulesAcceptance locale={locale} />}
      {send.isError && !ruleError && (
        <p role="alert">
          {send.error.message === 'rateLimit'
            ? t('limited')
            : send.error.message === 'validation'
              ? t('invalid')
              : t('error')}
        </p>
      )}
      {send.isSuccess && send.data.pending && <p role="status">{t('pending')}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (send.isPending || !draft.text.trim() || unavailable) return;
          const clientKey = draft.clientKey ?? crypto.randomUUID();
          onDraft({ ...draft, clientKey });
          send.mutate({ author, clientKey, locale, text: draft.text, replyTo: draft.replyTo });
        }}
      >
        {draft.replyTo && (
          <div className={styles.row}>
            <blockquote dir="auto">{quote?.text ?? t('unavailable')}</blockquote>
            <button
              type="button"
              disabled={send.isPending}
              aria-label={t('cancel')}
              onClick={() => edit({ text: draft.text })}
            >
              <X aria-hidden />
            </button>
          </div>
        )}
        <div className={styles.input}>
          <textarea
            ref={field}
            rows={2}
            required
            dir="auto"
            maxLength={chatTextLength}
            placeholder={t('placeholder')}
            aria-label={t('placeholder')}
            readOnly={send.isPending}
            value={draft.text}
            onChange={(event) => edit({ text: event.target.value, replyTo: draft.replyTo })}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.nativeEvent.isComposing &&
                !event.shiftKey &&
                window.matchMedia('(pointer: fine)').matches
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            aria-label={send.isPending ? t('sending') : send.isError ? t('retry') : t('send')}
            disabled={!draft.text.trim() || send.isPending || unavailable}
          >
            <ArrowUp aria-hidden />
          </button>
        </div>
      </form>
    </div>
  );
}
