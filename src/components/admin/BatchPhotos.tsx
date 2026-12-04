'use client';

import { useState } from 'react';
import { z } from 'zod';

import { localeConfig, locales } from '@/i18n/config';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { batchCaptionSchema } from '@/modules/admin-center/schema';
import { maxUploadBytes, supportedImageTypes } from '@/modules/uploads/validation';

import type { Locale } from '@/i18n/config';

const uploaded = z.object({ doc: z.object({ id: z.number() }) });
export function BatchPhotos({ locale }: { locale: Locale }) {
  const copy = adminCenterCopy[locale];
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [completed, setCompleted] = useState(0);
  return (
    <form
      className="greywiese-admin-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const captions = batchCaptionSchema.safeParse({
          ru: form.get('caption-ru'),
          uk: form.get('caption-uk'),
        });
        const files = form
          .getAll('files')
          .filter((file): file is File => file instanceof File && file.size > 0);
        if (
          !captions.success ||
          !files.length ||
          files.length > 10 ||
          files.some(
            (file) =>
              file.size > maxUploadBytes || !supportedImageTypes.some((type) => type === file.type),
          )
        ) {
          setMessage(copy.error);
          return;
        }
        setPending(true);
        setMessage('');
        setCompleted(0);
        try {
          for (const file of files) {
            const body = new FormData();
            body.set('file', file);
            body.set(
              '_payload',
              JSON.stringify({ alt: captions.data.ru, caption: captions.data.ru }),
            );
            const response = await fetch('/api/media?locale=ru', {
              method: 'POST',
              body,
              signal: AbortSignal.timeout(60000),
            });
            if (!response.ok) throw new Error('upload');
            const result = uploaded.parse(await response.json());
            const translated = await fetch(`/api/media/${result.doc.id}?locale=uk`, {
              method: 'PATCH',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ alt: captions.data.uk, caption: captions.data.uk }),
              signal: AbortSignal.timeout(15000),
            });
            if (!translated.ok) throw new Error('translation');
            setCompleted((value) => value + 1);
          }
          setMessage(copy.saved);
        } catch {
          setMessage(copy.error);
        } finally {
          setPending(false);
        }
      }}
    >
      <h1>{copy.photos}</h1>
      <p>{copy.batchHint}</p>
      <label>
        {copy.files}
        <input
          type="file"
          name="files"
          multiple
          accept={supportedImageTypes.join(',')}
          required
          disabled={pending}
        />
      </label>
      {locales.map((language) => (
        <label key={language} lang={language}>
          {adminCenterCopy[language].captions} · {localeConfig[language].name}
          <textarea
            required
            maxLength={2000}
            name={`caption-${language}`}
            rows={3}
            disabled={pending}
          />
        </label>
      ))}
      <button className="greywiese-admin-button" type="submit" disabled={pending}>
        {pending ? copy.saving : copy.upload}
      </button>
      <p role="status" aria-live="polite">
        {message} {completed ? new Intl.NumberFormat(locale).format(completed) : ''}
      </p>
    </form>
  );
}
