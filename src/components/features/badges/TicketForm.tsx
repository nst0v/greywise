'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { badgeRequest } from './api';
import styles from './badges.module.css';

export function TicketForm() {
  const t = useTranslations('badges');
  const query = useSearchParams();
  const [eventId, setEventId] = useState(query.get('eventId')?.slice(0, 12) ?? '');
  const [code, setCode] = useState(query.get('code')?.slice(0, 128) ?? '');
  const client = useQueryClient();
  const verify = useMutation({
    mutationFn: () => badgeRequest('ticket', { eventId: Number(eventId), code }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['badges'] }),
  });
  return (
    <section className={styles.section}>
      <h2>{t('ticketTitle')}</h2>
      <form
        className={styles.ticket}
        onSubmit={(event) => {
          event.preventDefault();
          verify.mutate();
        }}
      >
        <label>
          {t('eventId')}
          <input
            type="number"
            min="1"
            required
            value={eventId}
            onChange={(event) => setEventId(event.target.value)}
          />
        </label>
        <label>
          {t('ticketCode')}
          <input
            required
            minLength={6}
            maxLength={128}
            autoComplete="off"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </label>
        <button className={styles.button} disabled={verify.isPending}>
          {t('verifyTicket')}
        </button>
        {verify.isSuccess && <p role="status">{t('ticketSuccess')}</p>}
        {verify.isError && <p role="alert">{t('ticketError')}</p>}
      </form>
    </section>
  );
}
