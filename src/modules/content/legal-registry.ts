import { portal } from '@/config/portal';

export const legalDocuments = [
  { key: 'personal-data-consent', section: 'personalData', path: '/legal/privacy' },
  { key: 'community-rules', section: 'rules', path: '/rules' },
  { key: 'terms', section: 'terms', path: '/legal/terms' },
  { key: 'cookies', section: 'cookiePolicy', path: '/legal/cookies' },
  { key: 'copyright', section: 'copyrightPolicy', path: '/legal/copyright' },
  { key: 'age-policy', section: 'agePolicy', path: '/legal/age' },
] as const;
export type LegalDocumentKey = (typeof legalDocuments)[number]['key'];
export const legalValues = {
  entity: portal.legal.entity,
  contact: portal.legal.contact,
  storage: portal.legal.storageLocation,
  minAge: portal.minAge,
  adultAge: portal.adultAge,
  graceDays: portal.deletionGraceDays,
  reviewMinutes: portal.moderation.averageReviewMinutes,
};
