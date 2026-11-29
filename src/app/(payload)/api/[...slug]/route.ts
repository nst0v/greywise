import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from '@payloadcms/next/routes';

import { withRequestLogging } from '@/lib/request-logging';
import { protectWrite } from '@/modules/security/protect-write';
import config from '@payload-config';

export const GET = withRequestLogging(REST_GET(config));
export const POST = withRequestLogging(protectWrite(REST_POST(config)));
export const DELETE = withRequestLogging(protectWrite(REST_DELETE(config)));
export const PATCH = withRequestLogging(protectWrite(REST_PATCH(config)));
export const PUT = withRequestLogging(protectWrite(REST_PUT(config)));
export const OPTIONS = withRequestLogging(REST_OPTIONS(config));
