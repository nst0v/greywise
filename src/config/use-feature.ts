'use client';

import { isEnabled, type Feature } from './features';

export function useFeature(feature: Feature): boolean {
  return isEnabled(feature);
}
