import 'server-only';

import { randomUUID } from 'node:crypto';

import pino from 'pino';

export const logger = pino({
  level: 'info',
  base: { service: 'greywiese' },
  redact: {
    paths: [
      'password',
      'token',
      'secret',
      'authorization',
      'cookie',
      'headers.authorization',
      'headers.cookie',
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
