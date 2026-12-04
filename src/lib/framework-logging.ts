/* eslint-disable no-console -- Replace the framework's raw console boundary with private structured logs. */
import 'server-only';

import pino from 'pino';

import { loggerOptions } from './logger';

// The framework's onRequestError callback owns telemetry and its request ID.
const frameworkLogger = pino({ ...loggerOptions, hooks: {} });

let installed = false;

function originalError(args: readonly unknown[]): Error | undefined {
  for (const arg of args) {
    if (arg instanceof Error) return arg;
    if (!arg || typeof arg !== 'object') continue;
    for (const key of ['err', 'error']) {
      const value: unknown = Object.getOwnPropertyDescriptor(arg, key)?.value;
      if (value instanceof Error) return value;
    }
  }
  return undefined;
}

export function installPrivateConsole(): void {
  if (installed) return;
  installed = true;
  // Next also logs outside Pino, sometimes before onRequestError. Never pass its
  // SQL, URL, message or arbitrary context to the process's console destination.

  console.error = (...args: unknown[]) =>
    frameworkLogger.error({ err: originalError(args) }, 'Framework error');

  console.warn = (...args: unknown[]) =>
    frameworkLogger.warn({ err: originalError(args) }, 'Framework warning');
}
