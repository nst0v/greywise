'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';

import styles from './chat.module.css';
import { Composer } from './Composer';
import { History } from './History';
import { MessageActions } from './MessageActions';
import { chatRequest, type useChat } from './use-chat';

import type { ChatDraft, ChatPosition } from './session';
import type { Locale } from '@/i18n/config';
import type { RefObject } from 'react';

type Props = {
  chat: ReturnType<typeof useChat>;
  locale: Locale;
  account: boolean;
  focusReply: RefObject<boolean>;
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
  account,
  focusReply,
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
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const target = entries.find((entry) => entry.id === selected);
  const quote = chat.timeline.find((entry) => entry.id === draft.replyTo && !entry.pending);
  useLayoutEffect(() => {
    if (focusReply.current && field.current) {
      focusReply.current = false;
      field.current.focus({ preventScroll: true });
    }
  }, [focusReply, selected, draft.replyTo, page?.viewer.canPost]);
  const slow = useMutation({
    mutationFn: (active: boolean) => chatRequest('/api/chat/slow', { active }),
    onSuccess: refresh,
  });

  return (
    <>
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
        actions={(id, trigger) => {
          if (field.current?.readOnly) return;
          actionTrigger.current = trigger;
          setSelected(id);
        }}
        replyTo={draft.replyTo}
        quote={(replyTo) => {
          if (field.current?.readOnly) return;
          if (!field.current) focusReply.current = true;
          else field.current.focus({ preventScroll: true });
          if (replyTo !== draft.replyTo) onDraft({ text: draft.text, replyTo });
          setSelected(undefined);
        }}
      />
      {target && page ? (
        <MessageActions
          key={target.id}
          entry={target}
          locale={locale}
          moderate={page.viewer.canModerate}
          refresh={refresh}
          dismiss={() => {
            setSelected(undefined);
            actionTrigger.current?.focus({ preventScroll: true });
          }}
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
    </>
  );
}
