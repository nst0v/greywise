'use client';

import Link from 'next/link';
import { useState } from 'react';

import { localeConfig, locales } from '@/i18n/config';
import { publishQuickPost } from '@/modules/admin-center/actions';
import { adminCenterCopy } from '@/modules/admin-center/copy';

import type { Locale } from '@/i18n/config';

export function QuickPublication({
  locale,
  collection,
}: {
  locale: Locale;
  collection: 'posts' | 'news';
}) {
  const copy = adminCenterCopy[locale];
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; id?: number }>();
  return (
    <form
      className="greywiese-admin-form"
      data-testid="quick-publication"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        setResult(undefined);
        try {
          setResult(
            await publishQuickPost({
              collection,
              ru: { title: form.get('ru-title'), body: form.get('ru-body') },
              uk: { title: form.get('uk-title'), body: form.get('uk-body') },
            }),
          );
        } catch {
          setResult({ ok: false });
        } finally {
          setPending(false);
        }
      }}
    >
      <h1>{collection === 'posts' ? copy.article : copy.news}</h1>
      {locales.map((language) => (
        <fieldset key={language} lang={language}>
          <legend>{localeConfig[language].name}</legend>
          <label>
            {adminCenterCopy[language].titleField}
            <input required maxLength={200} name={`${language}-title`} />
          </label>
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
        {result ? (result.ok ? copy.saved : copy.error) : ''}
      </p>
      {result?.ok && result.id ? (
        <Link href={`/admin/collections/${collection}/${result.id}?locale=${locale}`}>
          {copy.edit}
        </Link>
      ) : null}
    </form>
  );
}
