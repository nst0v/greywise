import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@sentry/node', () => sdk);
vi.mock('@/lib/env', () => ({
  env: {
    NODE_ENV: 'production',
    SENTRY_DSN: 'https://key@sentry.invalid/1',
    SENTRY_RELEASE: 'deployed-commit',
  },
}));

import { privateErrorEvent, reportServerError } from '@/lib/error-reporting';

beforeEach(() => vi.clearAllMocks());

describe('server error telemetry privacy', () => {
  it('keeps only the release, request id and source positions', () => {
    const result = privateErrorEvent({
      type: undefined,
      event_id: 'event',
      message: 'person@example.invalid',
      request: { url: 'https://portal.invalid?token=private', cookies: { session: 'secret' } },
      user: { email: 'person@example.invalid', ip_address: '127.0.0.1' },
      breadcrumbs: [{ message: 'private form fields' }],
      extra: { sql: 'private query values' },
      contexts: { trace: { span_id: 'span', trace_id: 'trace', data: { private: true } } },
      tags: { requestId: 'request-1', private: 'secret' },
      exception: {
        values: [
          {
            type: 'private name',
            value: 'private error message',
            stacktrace: {
              frames: [
                {
                  filename: '/home/private-person/app/server.js?token=secret',
                  lineno: 5,
                  colno: 2,
                  vars: { email: 'person@example.invalid' },
                  context_line: 'secret=private',
                },
              ],
            },
          },
        ],
      },
    });
    const encoded = JSON.stringify(result);
    for (const secret of ['person@', 'private', 'secret', '127.0.0.1'])
      expect(encoded).not.toContain(secret);
    expect(result).toMatchObject({
      release: 'deployed-commit',
      tags: { requestId: 'request-1' },
      exception: { values: [{ stacktrace: { frames: [{ filename: 'server.js', lineno: 5 }] } }] },
    });
  });

  it('initializes one server SDK with automatic collection disabled and captures failures', async () => {
    const error = new Error('redacted before transport');
    await reportServerError(error, 'request-2');
    await Promise.all([reportServerError(error, 'request-3'), reportServerError(error)]);
    expect(sdk.init).toHaveBeenCalledOnce();
    expect(sdk.init).toHaveBeenCalledWith(
      expect.objectContaining({
        release: 'deployed-commit',
        defaultIntegrations: false,
        dataCollection: expect.objectContaining({
          userInfo: false,
          httpBodies: [],
          cookies: false,
        }),
        beforeSend: privateErrorEvent,
      }),
    );
    expect(sdk.captureException).toHaveBeenCalledOnce();
    expect(sdk.captureException).toHaveBeenLastCalledWith(error, {
      tags: { requestId: 'request-2' },
    });
  });
  it('lets a failed capture retry without turning telemetry into an application failure', async () => {
    const error = new Error('redacted retry');
    sdk.captureException.mockImplementationOnce(() => {
      throw new Error('SDK unavailable');
    });
    await expect(reportServerError(error, 'retry-request')).resolves.toBeUndefined();
    await expect(reportServerError(error, 'retry-request')).resolves.toBeUndefined();
    expect(sdk.captureException).toHaveBeenCalledTimes(2);
    expect(sdk.captureException).toHaveBeenLastCalledWith(error, {
      tags: { requestId: 'retry-request' },
    });
  });
});
