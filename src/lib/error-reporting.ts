import 'server-only';

import { env } from './env';

import type { ErrorEvent } from '@sentry/node';

function sourceFilename(filename?: string): string {
  const file = filename?.split(/[\\/]/u).at(-1)?.split('?')[0] ?? '';
  return /^[A-Za-z0-9_.-]+\.[cm]?[jt]sx?$/u.test(file) ? file : '[source]';
}

export function privateErrorEvent(event: ErrorEvent): ErrorEvent {
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: 'node',
    level: 'error',
    release: env.SENTRY_RELEASE,
    environment: env.NODE_ENV,
    tags:
      typeof event.tags?.requestId === 'string' &&
      /^[A-Za-z0-9_-]{1,128}$/u.test(event.tags.requestId)
        ? { requestId: event.tags.requestId }
        : undefined,
    exception: {
      values: event.exception?.values?.map((exception) => ({
        type: 'Error',
        value: '[REDACTED]',
        stacktrace: {
          frames: exception.stacktrace?.frames?.map((frame) => ({
            filename: sourceFilename(frame.filename),
            lineno: frame.lineno,
            colno: frame.colno,
          })),
        },
      })),
    },
  };
}

let client: Promise<typeof import('@sentry/node')> | undefined;
const reportedErrors = new WeakSet<Error>();

export async function reportServerError(error: unknown, requestId?: string): Promise<void> {
  if (!env.SENTRY_DSN || !env.SENTRY_RELEASE || env.NODE_ENV !== 'production') return;
  // Next emits the same exception through console and onRequestError.
  if (error instanceof Error) {
    if (reportedErrors.has(error)) return;
    reportedErrors.add(error);
  }
  try {
    const sentry = await (client ??= import('@sentry/node').then((sdk) => {
      sdk.init({
        dsn: env.SENTRY_DSN,
        release: env.SENTRY_RELEASE,
        environment: env.NODE_ENV,
        defaultIntegrations: false,
        enableOpenTelemetrySetup: false,
        enableRuntimeChannelInjection: false,
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
          databaseQueryData: false,
          queues: false,
          stackFrameVariables: false,
          frameContextLines: 0,
        },
        beforeSend: privateErrorEvent,
      });
      return sdk;
    }));
    sentry.captureException(error, { tags: { requestId } });
  } catch {
    if (error instanceof Error) reportedErrors.delete(error);
    // Telemetry must not turn a recoverable provider failure into an application failure.
  }
}
