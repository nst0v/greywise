import 'server-only';

import { randomUUID } from 'node:crypto';

import pino from 'pino';

import { reportServerError } from './error-reporting';

import type { LoggerOptions } from 'pino';

function dataProperty(value: unknown, key: string, inherited = false): unknown {
  if (!value || typeof value !== 'object') return undefined;
  try {
    let current: object | null = value;
    for (let depth = 0; current && depth < (inherited ? 4 : 1); depth++) {
      const descriptor = Object.getOwnPropertyDescriptor(current, key);
      if (descriptor) return 'value' in descriptor ? descriptor.value : undefined;
      current = inherited ? (Object.getPrototypeOf(current) as object | null) : null;
    }
  } catch {
    // Error wrappers may be proxies; logging must not invoke their accessors.
  }
  return undefined;
}

function safeErrorCode(error: unknown): string | undefined {
  const seen = new Set<object>();
  let current = error;
  for (let depth = 0; depth < 4; depth++) {
    if (!current || typeof current !== 'object' || seen.has(current)) return undefined;
    seen.add(current);
    const code = dataProperty(current, 'code');
    if (typeof code === 'string' && /^[A-Z0-9_]{1,64}$/u.test(code)) return code;
    current = dataProperty(current, 'cause');
  }
  return undefined;
}

export const loggerOptions: LoggerOptions = {
  level: 'info',
  base: { service: 'greywiese' },
  hooks: {
    logMethod(args, method, level) {
      if (args[0] instanceof Error) args = [{ err: args[0] }, 'Application operation failed'];
      const error = dataProperty(args[0], 'err');
      if (level >= 50 && error) {
        const requestId: unknown = this.bindings().requestId;
        void reportServerError(error, typeof requestId === 'string' ? requestId : undefined);
      }
      return method.apply(this, args);
    },
  },
  serializers: {
    err: (error: unknown) => {
      let name: unknown;
      try {
        if (error instanceof Error) name = dataProperty(error, 'name', true);
      } catch {
        // A proxy can throw during the native Error identity check.
      }
      return {
        type: typeof name === 'string' && /^[A-Za-z]{1,48}Error$/u.test(name) ? name : 'Error',
        code: safeErrorCode(error),
      };
    },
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
      '*.authorization',
      '*.cookie',
      'email',
      'phone',
      'address',
      'body',
      'payload',
      'req',
      'res',
      'user',
      'headers',
      'ip',
      'remoteAddress',
      '*.email',
      '*.phone',
      '*.address',
      '*.headers',
      '*.ip',
      '*.remoteAddress',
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
};

export const logger = pino(loggerOptions);

export function getRequestId(headers: Headers): string {
  const incoming = headers.get('x-request-id');
  return incoming && /^[A-Za-z0-9_-]{1,128}$/u.test(incoming) ? incoming : randomUUID();
}

export function createRequestLogger(requestId: string) {
  return logger.child({ requestId });
}
