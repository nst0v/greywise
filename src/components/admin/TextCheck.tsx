'use client';

import {
  useDocumentInfo,
  useField,
  useLocale,
  usePreferences,
  useTranslation,
} from '@payloadcms/ui';
import { createTranslator } from 'next-intl';
import { useId, useState } from 'react';

import { legalDocuments } from '@/modules/content/legal-registry';
import { textCheckCopy } from '@/modules/text-audit/admin-copy';
import {
  intentionalReasons,
  textCheckLocale,
  textFromValue,
} from '@/modules/text-audit/admin-data';
import { auditText, isLeftoverFinding } from '@/modules/text-audit/rules';

import './TextCheck.scss';

import type { Locale } from '@/i18n/config';

export function TextCheck() {
  const { value, path } = useField<unknown>();
  const locale = useLocale();
  const { i18n } = useTranslation();
  const { collectionSlug, globalSlug, id, data } = useDocumentInfo();
  const language = textCheckLocale(i18n.language);
  const active = textCheckLocale(locale.code);
  const text = textFromValue(value);
  const styleExempt =
    collectionSlug === 'pages' &&
    data?.lawyerReviewRequired === false &&
    legalDocuments.some((document) => document.key === data.key);
  const preferenceKey = `text-check:${collectionSlug ?? globalSlug ?? ''}:${id ?? 'new'}:${active}:${path}`;
  return (
    <TextCheckPanel
      key={`${active}:${text}`}
      text={text}
      locale={active}
      language={language}
      styleExempt={styleExempt}
      preferenceKey={preferenceKey}
    />
  );
}

function TextCheckPanel({
  text,
  locale,
  language,
  styleExempt,
  preferenceKey,
}: {
  text: string;
  locale: Locale;
  language: Locale;
  styleExempt: boolean;
  preferenceKey: string;
}) {
  const t = createTranslator({
    locale: language,
    messages: { textCheck: textCheckCopy[language] },
    namespace: 'textCheck',
  });
  const { getPreference, setPreference } = usePreferences();
  const findings = auditText(text, locale, { styleExempt });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const reasonId = useId();

  async function load() {
    if (loaded) return;
    setLoaded(true);
    setPending(true);
    try {
      setReasons(intentionalReasons(await getPreference<unknown>(preferenceKey), text));
    } catch {
      setMessage(t('failed'));
    } finally {
      setPending(false);
    }
  }

  async function mark(rule: string) {
    if (!reason.trim() || pending) return;
    setPending(true);
    const next = { ...reasons, [rule]: reason.trim() };
    try {
      await setPreference(preferenceKey, { text, reasons: next });
      setReasons(next);
      setReason('');
      setMessage(t('saved'));
    } catch {
      setMessage(t('failed'));
    } finally {
      setPending(false);
    }
  }

  return (
    <details
      className="greywiese-text-check"
      data-testid="text-check"
      onToggle={(event) => {
        if (event.currentTarget.open) void load();
      }}
    >
      <summary>
        {t('title')} · {findings.length}
      </summary>
      <p>{t('hint')}</p>
      {findings.length === 0 ? <p>{t('clean')}</p> : null}
      {findings.some(isLeftoverFinding) ? (
        <p role="alert">
          {t('blocked')} {t('draft')}
        </p>
      ) : null}
      {findings.length > 0 ? (
        <>
          <label htmlFor={reasonId}>{t('reason')}</label>
          <input
            id={reasonId}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <ul>
            {findings.map((finding) => (
              <li key={finding.rule}>
                <strong>{finding.severity === 'error' ? t('error') : t('warn')}</strong>
                <p>{finding.explanation}</p>
                <p>{finding.suggestion}</p>
                {reasons[finding.rule] ? (
                  <p>
                    {t('intentional')}: {reasons[finding.rule]}
                  </p>
                ) : null}
                {!isLeftoverFinding(finding) ? (
                  <button
                    className="greywiese-admin-button"
                    type="button"
                    disabled={pending || !reason.trim()}
                    onClick={() => void mark(finding.rule)}
                  >
                    {pending ? t('pending') : t('save')}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p role="status" aria-live="polite">
        {message}
      </p>
    </details>
  );
}
