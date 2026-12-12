'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import styles from './chat.module.css';
import { Composer } from './Composer';
import { History } from './History';
import { MessageActions } from './MessageActions';
import { chatRequest, type useChat } from './use-chat';

import type { ChatDraft, ChatPosition } from './session';
import type { Locale } from '@/i18n/config';

type Props = {
  chat: ReturnType<typeof useChat>;
  locale: Locale;
  account: boolean;
  questions: boolean;
  draft: ChatDraft;
  onDraft: (draft: ChatDraft) => void;
  onSent: (key: string) => void;
  savedPosition: ChatPosition | null;
  remember: (position: ChatPosition | null) => void;
  close: () => void;
};

export function RoomPane({
  chat,
  locale,
  questions,
  account,
  draft,
  onDraft,
  onSent,
  close,
  savedPosition,
  remember,
}: Props) {
  const t = useTranslations('chat');
  const { entries, page, refresh } = chat;
  const [selected, setSelected] = useState<number>();
  const field = useRef<HTMLTextAreaElement>(null);
  const target = entries.find((entry) => entry.id === selected);
  const quote = entries.find((entry) => entry.id === draft.replyTo && !entry.pending);
  const slow = useMutation({
    mutationFn: (active: boolean) => chatRequest('/api/chat/slow', { active }),
    onSuccess: refresh,
  });

  return (
    <div className={styles.pane}>
      <div className={styles.heading}>
        <div className={styles.row}>
          <h2>{t('title')}</h2>
          <button type="button" className={styles.collapse} aria-label={t('close')} onClick={close}>
            <ChevronDown aria-hidden />
          </button>
        </div>
        {questions && (
          <Link href={`/${locale}/questions`} onClick={close} prefetch={false}>
            {t('ask')} <ArrowUpRight aria-hidden />
          </Link>
        )}
      </div>
      {(page?.slow || page?.viewer.canModerate) && (
        <div className={styles.slow}>
          {page.slow && <span>{t('slow')}</span>}
          {page.viewer.canModerate && (
            <button type="button" disabled={slow.isPending} onClick={() => slow.mutate(!page.slow)}>
              {page.slow ? t('slowEnd') : t('slowStart')}
            </button>
          )}
          {slow.isError && <p role="alert">{t('failed')}</p>}
        </div>
      )}
      {chat.reconnecting && (
        <div className={styles.status} role="status">
          {t('reconnecting')}
          <button type="button" onClick={() => void refresh()}>
            {t('retry')}
          </button>
        </div>
      )}
      <History
        chat={chat}
        locale={locale}
        savedPosition={savedPosition}
        remember={remember}
        actions={setSelected}
        quote={(replyTo) => {
          onDraft({ text: draft.text, replyTo });
          setSelected(undefined);
          requestAnimationFrame(() => field.current?.focus());
        }}
      />
      {target && page ? (
        <MessageActions
          key={target.id}
          entry={target}
          locale={locale}
          moderate={page.viewer.canModerate}
          refresh={refresh}
          dismiss={() => setSelected(undefined)}
        />
      ) : (
        page && (
          <Composer
            locale={locale}
            draft={draft}
            account={account}
            viewer={page.viewer}
            quote={quote}
            onDraft={onDraft}
            onSent={onSent}
            field={field}
            refresh={refresh}
            close={close}
          />
        )
      )}
    </div>
  );
}
