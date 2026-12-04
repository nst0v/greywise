import 'server-only';

import { randomUUID } from 'node:crypto';

import pino from 'pino';

export const logger = pino({
  level: 'info',
  base: { service: 'greywiese' },
  serializers: {
    err: (error: unknown) => ({
      type: error instanceof Error ? error.name : 'Error',
      code:
        error && typeof error === 'object' && typeof Reflect.get(error, 'code') === 'string'
          ? Reflect.get(error, 'code')
          : undefined,
    }),
  },
  redact: {
    paths: [
      'password',
      'token',
      'secret',
      'totpSecret',
      'totpRecoveryHashes',
      '*.totpSecret',
      '*.totpRecoveryHashes',
      'authorization',
      'cookie',
      'headers.authorization',
      'headers.cookie',
      'email',
      'phone',
      'address',
      'body',
      'payload',
      '*.email',
      '*.phone',
      '*.password',
      '*.token',
      '*.secret',
      '*.body',
      '*.payload',
      'input',
      'job.input',
      'job.log',
      'job.taskStatus',
      'job.error',
    ],
    censor: '[REDACTED]',
  },
});

export function getRequestId(headers: Headers): string {
  const incoming = headers.get('x-request-id');
  return incoming && /^[A-Za-z0-9_-]{1,128}$/u.test(incoming) ? incoming : randomUUID();
}

export function createRequestLogger(requestId: string) {
  return logger.child({ requestId });
}
