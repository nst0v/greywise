'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowUp, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useLayoutEffect } from 'react';

import { RulesAcceptance } from '@/components/features/safety/tools';
import { chatReply } from '@/modules/chat/reply';

import styles from './chat.module.css';
import { QuotedMessage, type ChatLine } from './Message';
import { chatRequest } from './use-chat';

import type { ChatDraft } from './session';
import type { Locale } from '@/i18n/config';
import type { ChatHistory, ChatSend } from '@/modules/chat/model';
import type { RefObject } from 'react';

type Props = {
  locale: Locale;
  viewer: ChatHistory['viewer'];
  account: boolean;
  field: RefObject<HTMLTextAreaElement | null>;
  draft: ChatDraft;
  quote?: ChatLine;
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
  useLayoutEffect(() => {
    const node = field.current;
    if (!node || CSS.supports('field-sizing: content')) return;
    node.style.height = 'auto';
    node.style.height = `${node.scrollHeight + node.offsetHeight - node.clientHeight}px`;
  }, [draft.text, field, viewer.canPost]);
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
  const { limit, content } = chatReply(draft.text, quote);
  const disabled = !draft.text.trim() || draft.text.length > limit || send.isPending || unavailable;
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
          if (disabled) return;
          const clientKey = draft.clientKey ?? crypto.randomUUID();
          onDraft({ ...draft, clientKey });
          send.mutate({ author, clientKey, locale, ...content });
        }}
      >
        {draft.replyTo && (
          <div className={styles.reply}>
            <div role="status">
              <QuotedMessage source={quote} />
            </div>
            <button
              data-chat-dismiss=""
              type="button"
              disabled={send.isPending}
              aria-label={t('cancel')}
              onClick={() => {
                edit({ text: draft.text });
                field.current?.focus({ preventScroll: true });
              }}
            >
              <X aria-hidden />
            </button>
          </div>
        )}
        <div className={styles.input}>
          <textarea
            ref={field}
            rows={1}
            required
            dir="auto"
            maxLength={limit}
            aria-invalid={draft.text.length > limit}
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
            disabled={disabled}
          >
            <ArrowUp aria-hidden />
          </button>
        </div>
        {limit - draft.text.length <= 50 && (
          <output>{t('length', { count: draft.text.length, limit })}</output>
        )}
      </form>
    </div>
  );
}
