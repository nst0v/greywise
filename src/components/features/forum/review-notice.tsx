'use client';

import { useTranslations } from 'next-intl';

export function ReviewNotice({
  status,
  reason,
  minutes,
}: {
  status?: string;
  reason?: string;
  minutes?: number;
}) {
  const t = useTranslations('forum');
  if (!status || status === 'visible') return null;
  let explanation: string | undefined;
  switch (reason) {
    case 'personalData':
      explanation = t('reviewPersonalData');
      break;
    case 'newAccountLinks':
      explanation = t('reviewLinks');
      break;
    case 'shortener':
      explanation = t('reviewShortener');
      break;
    case 'duplicate':
      explanation = t('reviewDuplicate');
      break;
    case 'imageReview':
      explanation = t('reviewImage');
      break;
    case 'wordFilter':
      explanation = t('reviewWords');
      break;
  }
  return (
    <aside role="status">
      {explanation ? <p>{explanation}</p> : null}
      <p>{t('awaitingReview', { minutes: minutes ?? 60 })}</p>
    </aside>
  );
}
