import { Writable } from 'node:stream';

import pino from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/error-reporting', () => ({ reportServerError: vi.fn() }));

import { reportServerError } from '@/lib/error-reporting';
import { loggerOptions } from '@/lib/logger';

beforeEach(() => vi.clearAllMocks());

function capturedError(error: unknown) {
  let output = '';
  const destination = new Writable({
    write(chunk, _encoding, done) {
      output += String(chunk);
      done();
    },
  });
  pino(loggerOptions, destination)
    .child({ requestId: 'safe-request' })
    .error({ err: error }, 'Operation failed');
  return { output, value: JSON.parse(output) as unknown };
}

describe('structured logs privacy', () => {
  it('redacts both application and Payload logger fields including direct errors', () => {
    let output = '';
    const destination = new Writable({
      write(chunk, _encoding, done) {
        output += String(chunk);
        done();
      },
    });
    const log = pino(loggerOptions, destination).child({ requestId: 'safe-request' });
    log.error(
      {
        err: Object.assign(new Error('private-error'), { code: 'person@example.invalid' }),
        email: 'private-email',
        headers: { authorization: 'private-token', cookie: 'private-cookie' },
        job: { input: { email: 'private-job' }, error: 'private-detail' },
      },
      'Operation failed',
    );
    log.error(new Error('private-direct-error'));
    for (const secret of ['private-', 'person@']) expect(output).not.toContain(secret);
    expect(output).toContain('safe-request');
    expect(reportServerError).toHaveBeenCalledTimes(2);
  });
  it('exposes a wrapped database SQLSTATE while dropping every nested private field', () => {
    const databaseError = Object.assign(new Error('synthetic-person@example.invalid'), {
      code: '53300',
      query: 'SELECT private_record WHERE token=private-bearer',
      params: ['private-token', 'synthetic-person@example.invalid'],
      connection: 'postgres://private-user:private-password@private-host/database',
    });
    const error = new Error('Failed query with private parameters', {
      cause: new Error('private-wrapper', { cause: databaseError }),
    });
    const result = capturedError(error);
    expect(result.value).toMatchObject({
      err: { type: 'Error', code: '53300' },
      requestId: 'safe-request',
    });
    for (const secret of [
      'synthetic-person',
      'private-',
      'SELECT',
      'params',
      'query',
      'cause',
      'stack',
    ])
      expect(result.output).not.toContain(secret);
    expect(reportServerError).toHaveBeenLastCalledWith(error, 'safe-request');
  });

  it('preserves an existing safe outer code and normal built-in error type', () => {
    const error = Object.assign(
      new TypeError('private-error', {
        cause: Object.assign(new Error('private-database'), { code: '53300' }),
      }),
      { code: 'QUERY_FAILED' },
    );
    expect(capturedError(error).value).toMatchObject({
      err: { type: 'TypeError', code: 'QUERY_FAILED' },
    });
  });

  it.each(['person@example.invalid', 'unsafe-code', '42501\nSELECT', 'A'.repeat(65), 53300, null])(
    'omits an unsafe error code %s without coercion',
    (code) => {
      const error = Object.assign(new Error('private-error'), { code });
      const result = capturedError(error);
      expect(result.value).toMatchObject({ err: { type: 'Error' } });
      expect(result.output).not.toContain('"code"');
    },
  );

  it('can find a safe cause code after an unsafe outer code without logging the rejected value', () => {
    const error = Object.assign(
      new Error('private-wrapper', {
        cause: Object.assign(new Error('private-cause'), { code: 'ECONNREFUSED' }),
      }),
      { code: 'synthetic-person@example.invalid' },
    );
    const result = capturedError(error);
    expect(result.value).toMatchObject({ err: { code: 'ECONNREFUSED' } });
    expect(result.output).not.toContain('synthetic-person');
  });

  it('stops at a cause cycle instead of recursively serializing private errors', () => {
    const first = new Error('private-first');
    const second = new Error('private-second', { cause: first });
    Object.defineProperty(first, 'cause', { value: second });
    const result = capturedError(first);
    expect(result.value).toMatchObject({ err: { type: 'Error' } });
    expect(result.output).not.toContain('"code"');
    expect(result.output).not.toContain('private-');
  });

  it('bounds traversal to four error objects', () => {
    const databaseError = Object.assign(new Error('private-leaf'), { code: '53300' });
    let error: Error = databaseError;
    for (let depth = 0; depth < 3; depth++) error = new Error('private-wrapper', { cause: error });
    expect(capturedError(error).value).toMatchObject({ err: { code: '53300' } });
    const tooDeep = capturedError(new Error('private-top', { cause: error }));
    expect(tooDeep.output).not.toContain('"code"');
    expect(tooDeep.output).not.toContain('private-');
  });

  it('does not execute code, cause, name, message or stack accessors', () => {
    const read = vi.fn(() => {
      throw new Error('private getter must not run');
    });
    const error = new Error('private-error');
    for (const key of ['stack', 'message', 'name', 'code', 'cause'])
      Object.defineProperty(error, key, { configurable: true, get: read });
    const result = capturedError(error);
    expect(result.value).toMatchObject({ err: { type: 'Error' } });
    expect(result.output).not.toContain('"code"');
    expect(read).not.toHaveBeenCalled();
  });

  it('does not execute accessors while descending through a non-Error cause wrapper', () => {
    const read = vi.fn(() => {
      throw new Error('private cause getter must not run');
    });
    const cause = Object.defineProperties(
      {},
      {
        code: { get: read },
        cause: { get: read },
        query: { get: read },
      },
    );
    const result = capturedError(new Error('private-wrapper', { cause }));
    expect(result.output).not.toContain('"code"');
    expect(read).not.toHaveBeenCalled();
  });

  it('tolerates error wrappers whose reflection traps throw', () => {
    const wrapped = new Proxy(
      {},
      {
        getOwnPropertyDescriptor() {
          throw new Error('private descriptor trap');
        },
        getPrototypeOf() {
          throw new Error('private prototype trap');
        },
      },
    );
    const result = capturedError(new Error('private-wrapper', { cause: wrapped }));
    expect(result.value).toMatchObject({ err: { type: 'Error' } });
    expect(result.output).not.toContain('private-');
    expect(result.output).not.toContain('"code"');
  });
});
