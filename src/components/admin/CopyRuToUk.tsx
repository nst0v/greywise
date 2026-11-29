'use client';

import { useDocumentInfo, useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';
import { useState } from 'react';

import { getAdminMessages } from '@/i18n/admin';
import { defaultLocale, isLocale } from '@/i18n/config';
import { copyRuToUkAction } from '@/modules/content/copy-actions';

export function CopyRuToUk() {
  const { id, collectionSlug } = useDocumentInfo();
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const messages = getAdminMessages(locale);
  const t = createTranslator({ locale, messages });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  if (!id || (collectionSlug !== 'pages' && collectionSlug !== 'media')) return null;
  async function copy() {
    setPending(true);
    setMessage('');
    try {
      const result = await copyRuToUkAction({ id, collection: collectionSlug });
      setMessage(
        result.ok
          ? result.copied
            ? t('localization.copySuccess')
            : t('localization.copyExists')
          : result.error === 'missing'
            ? t('localization.copyMissing')
            : t('errors.unavailable'),
      );
    } catch {
      setMessage(t('errors.unavailable'));
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        className="greywiese-admin-button"
        disabled={pending}
        onClick={() => void copy()}
        type="button"
      >
        {t('localization.copyRuToUk')}
      </button>
      <p aria-live="polite" role="status">
        {message}
      </p>
    </div>
  );
}
