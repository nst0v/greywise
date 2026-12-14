'use client';

import Link from 'next/link';
import { useState } from 'react';

import { localeConfig, locales } from '@/i18n/config';
import { publishQuickPost } from '@/modules/admin-center/actions';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { formats, series } from '@/modules/feed/series';
import { textCheckCopy } from '@/modules/text-audit/admin-copy';

import styles from './EditorialDesk.module.css';
import { PostCover } from './PostCover';

import type { Locale } from '@/i18n/config';
import type { Where } from 'payload';

export function QuickPublication({
  locale,
  collection,
  vipOnly,
  allowVip,
  coverOptions,
}: {
  locale: Locale;
  collection: 'posts' | 'news';
  vipOnly: boolean;
  allowVip: boolean;
  coverOptions?: Where;
}) {
  const copy = adminCenterCopy[locale];
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; id?: number; blockedText?: boolean }>();
  const failure = result?.blockedText ? textCheckCopy[locale].blocked : copy.error;
  const [vip, setVip] = useState(vipOnly);
  const post = collection === 'posts';
  const heading = post ? (vip ? copy.vip : copy.article) : copy.news;
  return (
    <form
      className={`greywiese-admin-form ${styles.editor}`}
      data-testid="quick-publication"
      onSubmit={async (event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (pending || result?.ok) return;
        const form = new FormData(event.currentTarget);
        const translation = (language: Locale) => ({
          title: form.get(`${language}-title`),
          body: form.get(`${language}-body`),
          ...(post ? { excerpt: form.get(`${language}-excerpt`) || undefined } : {}),
        });
        setPending(true);
        setResult(undefined);
        try {
          setResult(
            await publishQuickPost({
              collection,
              ru: translation('ru'),
              uk: translation('uk'),
              ...(post
                ? {
                    series: form.get('series') || undefined,
                    format: form.get('format'),
                    minLevel: vip ? 1 : 0,
                    pinned: form.has('pinned'),
                    cover: form.has('cover') ? Number(form.get('cover')) : undefined,
                  }
                : {}),
            }),
          );
        } catch {
          setResult({ ok: false });
        } finally {
          setPending(false);
        }
      }}
    >
      <h1>{heading}</h1>
      {post && (
        <fieldset className={styles.settings} disabled={pending || result?.ok}>
          <label>
            {copy.format}
            <select name="format" defaultValue="personal">
              {Object.entries(formats).map(([id, label]) => (
                <option key={id} value={id}>
                  {label[locale]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {copy.series}
            <select name="series" defaultValue="">
              <option value="">{copy.noSeries}</option>
              {Object.entries(series).map(([id, label]) => (
                <option key={id} value={id}>
                  {label[locale]}
                </option>
              ))}
            </select>
          </label>
          {allowVip && (
            <label>
              {copy.audience}
              <select
                name="audience"
                value={vip ? 'vip' : 'open'}
                onChange={(event) => setVip(event.target.value === 'vip')}
              >
                <option value="open">{copy.everyone}</option>
                <option value="vip">{copy.members}</option>
              </select>
            </label>
          )}
          <label className={styles.check}>
            <input type="checkbox" name="pinned" aria-describedby={vip ? undefined : 'pin-note'} />
            {copy.pinPost}
          </label>
          {!vip && <small id="pin-note">{copy.postPriority}</small>}
          {coverOptions && <PostCover locale={locale} options={coverOptions} />}
        </fieldset>
      )}
      {vip && <p className={styles.visibility}>{copy.visibility}</p>}
      {locales.map((language) => (
        <fieldset key={language} lang={language} disabled={pending || result?.ok}>
          <legend>{localeConfig[language].name}</legend>
          <label>
            {adminCenterCopy[language].titleField}
            <input required maxLength={200} name={`${language}-title`} />
          </label>
          {post && (
            <label>
              {adminCenterCopy[language].publicNote}
              <textarea maxLength={600} rows={2} name={`${language}-excerpt`} />
            </label>
          )}
          <label>
            {adminCenterCopy[language].body}
            <textarea required maxLength={50000} rows={7} name={`${language}-body`} />
          </label>
        </fieldset>
      ))}
      <button className="greywiese-admin-button" type="submit" disabled={pending || result?.ok}>
        {pending ? copy.saving : copy.publish}
      </button>
      <p role="status" aria-live="polite">
        {result ? (result.ok ? copy.saved : failure) : ''}
      </p>
      {result?.ok && result.id ? (
        <Link href={`/admin/collections/${collection}/${result.id}?locale=${locale}`}>
          {copy.edit}
        </Link>
      ) : null}
    </form>
  );
}
