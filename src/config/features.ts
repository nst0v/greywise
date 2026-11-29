export const features = {
  shop: false,
  forum: false,
  fanUploads: false,
  vip: false,
  adsPage: false,
  contests: false,
  giftSubscriptions: false,
  realtime: false,
  courses: false,
  blog: false,
  demoTour: false,
} as const satisfies Record<string, boolean>;

export type Feature = keyof typeof features;

export function isEnabled(feature: Feature): boolean {
  return features[feature];
}
