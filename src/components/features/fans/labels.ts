import type { NamespacedTranslator } from '@/i18n/messages';

export const fanTabs = (t: NamespacedTranslator<'fans'>) => [
  { value: 'new', label: t('new') },
  { value: 'popular', label: t('popular') },
  { value: 'art', label: t('art') },
  { value: 'concerts', label: t('concerts') },
  { value: 'edits', label: t('edits') },
  { value: 'text', label: t('text') },
];
export const fanStatus = (t: NamespacedTranslator<'fans'>) => ({
  pending: t('pending'),
  approved: t('approved'),
  rejected: t('rejected'),
  draft: t('draft'),
  submissions: t('submissions'),
  voting: t('voting'),
  closed: t('closed'),
  canceled: t('canceled'),
});
export const fanErrors = (t: NamespacedTranslator<'fans'>): Record<string, string> => ({
  credentials: t('forbidden'),
  unverified: t('forbidden'),
  expired: t('connection'),
  paused: t('paused'),
  connection: t('connection'),
  validation: t('validation'),
  rateLimit: t('rateLimit'),
  forbidden: t('forbidden'),
  unavailable: t('unavailable'),
  invalidFile: t('invalidFile'),
  duplicate: t('duplicate'),
  unsafeFile: t('unsafeFile'),
  processingFailed: t('processingFailed'),
});
