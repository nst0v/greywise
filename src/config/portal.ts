export const portal = {
  minAge: 16,
  adultAge: 18,
  deletionGraceDays: 30,
  consentVersion: '2026-12-04',
  moderation: {
    averageReviewMinutes: 60,
    trustedApprovals: 3,
    linkMinimumAgeDays: 3,
  },
  retention: { pendingUploadDays: 7, webhookPayloadDays: 90 },
  legal: {
    entity: '[LEGAL_ENTITY]',
    contact: '[LEGAL_CONTACT]',
    storageLocation: '[STORAGE_LOCATION]',
    targetCountries: [] as string[],
    lawyerReviewRequired: true,
    copyrightSubmissions: true,
    analyticsEnabled: false,
    cookieConsentVersion: '2026-12-04',
    cookieConsentDays: 180,
    supportResources: [] as { label: { ru: string; uk: string }; url: string }[],
  },
} as const;
