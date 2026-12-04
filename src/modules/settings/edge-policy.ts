import { z } from 'zod';

import { features } from '@/config/features';

import type { SitePolicy } from './policy';

const schema = z.object({
  features: z.record(
    z.enum(Object.keys(features) as [keyof typeof features, ...(keyof typeof features)[]]),
    z.boolean(),
  ),
  maintenanceMode: z.boolean(),
});
// Public canonical origin is injected by Next config, never taken from the Host header.
declare const GREYWIESE_SITE_ORIGIN: string;
let cached: { until: number; value: SitePolicy } | undefined;
let pending: Promise<SitePolicy> | undefined;

export async function fetchSitePolicy(): Promise<SitePolicy> {
  if (cached && cached.until > Date.now()) return cached.value;
  pending ??= loadSitePolicy().finally(() => {
    pending = undefined;
  });
  return pending;
}

async function loadSitePolicy(): Promise<SitePolicy> {
  const response = await fetch(new URL('/api/site-policy', GREYWIESE_SITE_ORIGIN), {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) throw new Error('site_policy_unavailable');
  const value = schema.parse(await response.json());
  cached = { until: Date.now() + 5000, value };
  return value;
}
