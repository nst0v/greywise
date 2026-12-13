'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { ReportForm } from '@/components/features/safety/tools';

import styles from './chat.module.css';
import { chatRequest } from './use-chat';

import type { Locale } from '@/i18n/config';
import type { ChatEntry } from '@/modules/chat/model';

const collection = 'chatMessages';
type Props = {
  entry: ChatEntry;
  locale: Locale;
  moderate: boolean;
  dismiss: () => void;
  refresh: () => Promise<void>;
};

export function MessageActions({ entry, locale, moderate, dismiss, refresh }: Props) {
  const t = useTranslations('chat');
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  const mutation = useMutation({
    mutationFn: (action: 'block' | 'hide' | 'mute24h') =>
      action === 'block'
        ? chatRequest('/api/account/block', { id: entry.author, active: true, locale })
        : chatRequest('/api/safety/resolve', {
            targets: [{ collection: 'chatMessages', id: entry.id }],
            reason,
            action,
            locale,
          }),
    onSuccess: async () => {
      await Promise.all([
        refresh(),
        client.invalidateQueries({ queryKey: ['safety'] }),
        client.invalidateQueries({ queryKey: ['forum'] }),
      ]);
      dismiss();
    },
  });
  return (
    <div className={styles.actions}>
      <div className={styles.row}>
        <strong className={styles.author}>{entry.nickname}</strong>
        <button
          ref={close}
          data-chat-dismiss=""
          type="button"
          aria-label={t('dismiss')}
          onClick={dismiss}
        >
          <X aria-hidden />
        </button>
      </div>
      {report ? (
        <ReportForm collection={collection} id={entry.id} locale={locale} />
      ) : (
        <>
          <button type="button" onClick={() => setReport(true)}>
            {t('report')}
          </button>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate('block')}
          >
            {t('block')}
          </button>
          {moderate && (
            <>
              <input
                maxLength={2000}
                aria-label={t('reason')}
                placeholder={t('reason')}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <button
                type="button"
                disabled={mutation.isPending || !reason.trim()}
                onClick={() => mutation.mutate('hide')}
              >
                {t('hide')}
              </button>
              <button
                type="button"
                disabled={mutation.isPending || !reason.trim()}
                onClick={() => mutation.mutate('mute24h')}
              >
                {t('mute')}
              </button>
            </>
          )}
          {mutation.isError && <p role="alert">{t('failed')}</p>}
        </>
      )}
    </div>
  );
}
