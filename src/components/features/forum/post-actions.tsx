'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { reportReasons } from '@/modules/schema/community-constants';

import { postForum } from './api';
import { Composer } from './composer';
import styles from './forum.module.css';
import { useForumLabels } from './labels';
import { ForumSheet } from './sheet';

import type { Locale } from '@/i18n/config';
import type { ForumPost, ForumThread, ForumViewer } from '@/modules/forum/types';

export function PostActions({
  item,
  collection,
  thread,
  viewer,
  locale,
  canReply,
}: {
  item: ForumPost | ForumThread;
  collection: 'threads' | 'posts_forum';
  thread: number;
  viewer: ForumViewer;
  locale: Locale;
  canReply: boolean;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const client = useQueryClient();
  const [reply, setReply] = useState(false);
  const [edit, setEdit] = useState(false);
  const [report, setReport] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reason, setReason] = useState<string>('spam');
  const [details, setDetails] = useState('');
  const [staffAction, setStaffAction] = useState<'warn' | 'mute' | null>(null);
  const mutation = useMutation({
    mutationFn: ({ action, input }: { action: string; input: object }) =>
      postForum(action, { ...input, locale }),
    onSuccess: async () => {
      setConfirmDelete(false);
      setStaffAction(null);
      await client.invalidateQueries({ queryKey: ['forum'] });
    },
  });
  const own = viewer.id === item.author.id;
  const editable = own && Date.now() - Date.parse(item.createdAt) <= 15 * 60_000 && !item.deletedAt;
  return (
    <>
      <div className={styles.actions}>
        {canReply && !item.deletedAt ? (
          <button className={styles.button} type="button" onClick={() => setReply(true)}>
            {t('reply')}
          </button>
        ) : null}
        {editable ? (
          <button className={styles.button} type="button" onClick={() => setEdit(true)}>
            {t('edit')}
          </button>
        ) : null}
        {(own || viewer.canModerate) && !item.deletedAt ? (
          <button className={styles.button} type="button" onClick={() => setConfirmDelete(true)}>
            {t('delete')}
          </button>
        ) : null}
        {viewer.id && !own && !item.deletedAt ? (
          <button className={styles.button} type="button" onClick={() => setReport(true)}>
            {t('report')}
          </button>
        ) : null}
        {viewer.canModerate && !own ? (
          <>
            <button className={styles.button} type="button" onClick={() => setStaffAction('warn')}>
              {t('warn')}
            </button>
            <button className={styles.button} type="button" onClick={() => setStaffAction('mute')}>
              {t('mute')}
            </button>
          </>
        ) : null}
      </div>
      <Composer
        key={`reply-${viewer.id}-${item.id}`}
        locale={locale}
        ownerId={viewer.id}
        open={reply}
        onOpenChange={setReply}
        mode={{
          kind: 'reply',
          thread,
          ...(collection === 'posts_forum'
            ? { parent: item.id, nickname: item.author.nickname }
            : {}),
        }}
      />
      <Composer
        key={`edit-${viewer.id}-${item.id}-${item.editedAt ?? ''}`}
        locale={locale}
        ownerId={viewer.id}
        open={edit}
        onOpenChange={setEdit}
        mode={{
          kind: 'edit',
          ...(collection === 'threads' ? { thread: item.id } : { post: item.id }),
          body: item.body,
          images: item.images,
        }}
      />
      <ForumSheet open={confirmDelete} onOpenChange={setConfirmDelete} title={t('delete')}>
        <p>{t('deleteConfirm')}</p>
        <button
          className={styles.button}
          type="button"
          disabled={mutation.isPending}
          onClick={() =>
            mutation.mutate({
              action: 'delete',
              input: collection === 'threads' ? { thread: item.id } : { post: item.id },
            })
          }
        >
          {t('delete')}
        </button>
        {mutation.isError ? <p role="alert">{t('errorBody')}</p> : null}
      </ForumSheet>
      <ForumSheet open={report} onOpenChange={setReport} title={t('report')}>
        {mutation.isSuccess ? (
          <p role="status">{t('reportSent')}</p>
        ) : (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate({
                action: 'report',
                input: { collection, id: item.id, reason, details },
              });
            }}
          >
            <label className={styles.field}>
              {t('reportReason')}
              <select value={reason} onChange={(event) => setReason(event.target.value)}>
                {reportReasons.map((value) => (
                  <option value={value} key={value}>
                    {labels.reportReasons[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              {t('reportDetails')}
              <textarea
                value={details}
                maxLength={4000}
                onChange={(event) => setDetails(event.target.value)}
              />
            </label>
            <button className={styles.button} type="submit" disabled={mutation.isPending}>
              {t('send')}
            </button>
            {mutation.isError ? <p role="alert">{t('errorBody')}</p> : null}
          </form>
        )}
      </ForumSheet>
      <ForumSheet
        open={staffAction !== null}
        onOpenChange={(open) => {
          if (!open) setStaffAction(null);
        }}
        title={t(staffAction === 'mute' ? 'mute' : 'warn')}
      >
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (staffAction)
              mutation.mutate({
                action: staffAction,
                input: {
                  user: item.author.id,
                  reason: details,
                  ...(staffAction === 'mute' ? { minutes: 1440 } : {}),
                },
              });
          }}
        >
          <label className={styles.field}>
            {t('reportDetails')}
            <textarea
              required
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={2000}
            />
          </label>
          <button className={styles.button} type="submit" disabled={mutation.isPending}>
            {t('save')}
          </button>
          {mutation.isError ? <p role="alert">{t('errorBody')}</p> : null}
        </form>
      </ForumSheet>
    </>
  );
}
