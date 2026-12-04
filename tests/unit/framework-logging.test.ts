import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

function frameworkOutput(mode: 'production' | 'test', runtime = 'node') {
  const result = spawnSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      './tests/fixtures/framework-logging.mjs',
      runtime,
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: mode,
        NODE_OPTIONS: '--max-old-space-size=256 --no-warnings',
        SENTRY_DSN: '',
        SENTRY_RELEASE: '',
      },
      encoding: 'utf8',
      timeout: 15_000,
    },
  );
  if (result.error) throw result.error;
  expect(result.status).toBe(0);
  return { stdout: result.stdout, stderr: result.stderr };
}

describe('framework console privacy at the production bootstrap', () => {
  it('filters installed Next error/warn paths and raw console arguments in a real subprocess', () => {
    const result = frameworkOutput('production');
    expect(result.stderr).toBe('');
    const output = result.stdout;
    for (const privateValue of [
      'synthetic-person',
      'synthetic-private',
      'SELECT',
      'private_record',
      'params',
      'cause',
    ])
      expect(output).not.toContain(privateValue);
    const lines: unknown[] = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as unknown);
    expect(lines[0]).toEqual({ bootstrap: true, installed: true, stable: true });
    expect(lines).toHaveLength(7);
    expect(lines.slice(1)).toEqual([
      expect.objectContaining({
        level: 50,
        msg: 'Framework error',
        err: { type: 'TypeError', code: 'QUERY_FAILED' },
      }),
      expect.objectContaining({ level: 40, msg: 'Framework warning' }),
      expect.objectContaining({
        level: 50,
        msg: 'Framework error',
        err: { type: 'TypeError', code: 'QUERY_FAILED' },
      }),
      expect.objectContaining({
        level: 40,
        msg: 'Framework warning',
        err: { type: 'TypeError', code: 'QUERY_FAILED' },
      }),
      expect.objectContaining({ level: 50, msg: 'Framework error' }),
      expect.objectContaining({
        level: 40,
        msg: 'Framework warning',
        err: { type: 'TypeError', code: 'QUERY_FAILED' },
      }),
    ]);
  });

  it('preserves the development/test console and excludes the Node bootstrap at the edge', () => {
    for (const [mode, runtime] of [
      ['test', 'node'],
      ['production', 'edge'],
    ] as const) {
      const firstLine = frameworkOutput(mode, runtime).stdout.split('\n')[0] ?? '';
      expect(JSON.parse(firstLine)).toEqual({ bootstrap: true, installed: false, stable: true });
    }
  });
});
