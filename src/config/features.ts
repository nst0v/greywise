// Disabled sections return 404 and are omitted from navigation.
export const features = {
  music: true,
  watch: true,
  fans: true,
  events: true,
  account: true,
  shop: true,
  shopCheckout: false,
  forum: true,
  fanUploads: true,
  vip: true,
  adsPage: true,
  contests: true,
  courses: true,
  blog: true,
  chat: true,
  questions: true,
  polls: true,
  giftSubscriptions: false,
  realtime: false,
  demoTour: true,
  authVk: false,
} satisfies Record<string, boolean>;

export type Feature = keyof typeof features;

export function isEnabled(feature: Feature): boolean {
  return features[feature];
}
