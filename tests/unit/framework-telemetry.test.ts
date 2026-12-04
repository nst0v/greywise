/* eslint-disable no-console -- Deliberately exercise the framework console boundary. */
import { describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@sentry/node', () => sdk);
vi.mock('@/lib/env', () => ({
  env: {
    NODE_ENV: 'production',
    SENTRY_DSN: 'https://key@sentry.invalid/1',
    SENTRY_RELEASE: 'framework-test-release',
  },
}));

import { onRequestError } from '@/instrumentation';
import { installPrivateConsole } from '@/lib/framework-logging';
import { logger } from '@/lib/logger';

describe('framework telemetry ownership', () => {
  it('leaves framework capture to request instrumentation and preserves application error capture', async () => {
    const originalError = console.error;
    const originalWarn = console.warn;
    installPrivateConsole();
    try {
      const error = new Error('synthetic-person@example.invalid');
      console.error(error);
      console.warn(error);
      await onRequestError(error, { headers: { 'x-request-id': 'framework-request' } });
      expect(sdk.captureException).toHaveBeenCalledOnce();
      expect(sdk.captureException).toHaveBeenCalledWith(error, {
        tags: { requestId: 'framework-request' },
      });

      const applicationError = new Error('synthetic-private-bearer');
      logger
        .child({ requestId: 'application-request' })
        .error({ err: applicationError }, 'Application operation failed');
      await vi.waitFor(() => expect(sdk.captureException).toHaveBeenCalledTimes(2));
      expect(sdk.captureException).toHaveBeenLastCalledWith(applicationError, {
        tags: { requestId: 'application-request' },
      });
    } finally {
      console.error = originalError;
      console.warn = originalWarn;
    }
  });
});
