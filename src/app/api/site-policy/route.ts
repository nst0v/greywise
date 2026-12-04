import { getSitePolicy } from '@/modules/settings/runtime';

export const dynamic = 'force-dynamic';
export const GET = async () =>
  Response.json(await getSitePolicy(), { headers: { 'cache-control': 'no-store' } });
