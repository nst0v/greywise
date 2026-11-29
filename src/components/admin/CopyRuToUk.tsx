'use client';

import { useDocumentInfo, useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';
import { useState } from 'react';

import { copyRuToUkAction } from '@/modules/content/copy-actions';

import ru from '../../../messages/ru/admin-lite.json';
import uk from '../../../messages/uk/admin-lite.json';

export function CopyRuToUk() {
  const { id, collectionSlug } = useDocumentInfo();
  const { i18n } = useTranslation();
  const locale = i18n.language === 'uk' ? 'uk' : 'ru';
  const t = createTranslator({ locale, messages: locale === 'uk' ? uk : ru });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  if (!id || (collectionSlug !== 'pages' && collectionSlug !== 'media')) return null;
  async function copy() {
    setPending(true);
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
    setPending(false);
  }
  return (
    <div>
      <button disabled={pending} onClick={() => void copy()} type="button">
        {t('localization.copyRuToUk')}
      </button>
      <p aria-live="polite" role="status">
        {message}
      </p>
    </div>
  );
}
