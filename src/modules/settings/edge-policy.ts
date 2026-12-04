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
let cached: { origin: string; until: number; value: SitePolicy } | undefined;
export async function fetchSitePolicy(origin: string): Promise<SitePolicy> {
  if (cached?.origin === origin && cached.until > Date.now()) return cached.value;
  const response = await fetch(new URL('/api/site-policy', origin), {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) throw new Error('site_policy_unavailable');
  const value = schema.parse(await response.json());
  cached = { origin, until: Date.now() + 5000, value };
  return value;
}
