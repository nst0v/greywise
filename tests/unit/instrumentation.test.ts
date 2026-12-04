import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/error-reporting', () => ({ reportServerError: vi.fn() }));

import { onRequestError } from '@/instrumentation';
import { reportServerError } from '@/lib/error-reporting';

describe('Next server-rendering failures', () => {
  it('correlates an uncaught framework error without forwarding request headers or body', async () => {
    const error = new Error('redacted before transport');
    await onRequestError(error, {
      headers: {
        'x-request-id': 'render-request',
        cookie: 'private-cookie',
        authorization: 'private-token',
      },
    });
    expect(reportServerError).toHaveBeenCalledWith(error, 'render-request');
  });
});
