import { handleAnalyticsVisit, revokeAnalytics } from '@/modules/analytics/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handleAnalyticsVisit;
export const DELETE = revokeAnalytics;
