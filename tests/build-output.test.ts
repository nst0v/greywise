import { describe, expect, it, vi } from 'vitest';

import { hasBuildDiagnostic, runBuildChecks } from '../scripts/build-output.mjs';

describe('warnings fail production builds', () => {
  it.each([
    '⚠ Compiled with warnings in 9.0s',
    'Warning: a dependency could not be resolved',
    '\u001b[33mWarning: a colored warning\u001b[0m',
    '(node:123) [DEP0040] DeprecationWarning: A deprecated API was called',
    '(node:123) ExperimentalWarning: An experimental API was used',
    'warn  - A Next.js warning',
    'WARNING in ./src/example.ts',
    '{"level":40,"time":123,"msg":"Missing configuration"}',
    '⨯ ESLint: Failed to load a plugin',
    'ESLint: Configuration could not be loaded',
    'Error: Cannot resolve an imported dependency',
  ])('rejects warning output: %s', (output) => {
    expect(hasBuildDiagnostic(output)).toBe(true);
  });

  it('accepts a clean build including the explicit experimental option listing', () => {
    expect(
      hasBuildDiagnostic(
        '▲ Next.js 15.4.11\n- Experiments (use with caution):\n  ✓ globalNotFound\n     ⨯ preloadEntriesOnStart\n✓ Compiled successfully\nRoute (app)\n┌ ○ /ru',
      ),
    ).toBe(false);
  });
});

describe('sequential production build checks', () => {
  it('runs translation generation, lint and types before compilation', () => {
    const run = vi.fn<(_args: string[]) => number | null>(() => 0);
    expect(runBuildChecks(run)).toBe(0);
    expect(run.mock.calls.map((call) => call[0])).toEqual([
      ['--import', 'tsx', 'scripts/generate-i18n.ts'],
      ['node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0'],
      ['node_modules/typescript/bin/tsc', '--noEmit'],
    ]);
  });
  it.each([2, null])('stops after a failed or terminated check (%s)', (status) => {
    const run = vi
      .fn<(_args: string[]) => number | null>()
      .mockReturnValueOnce(0)
      .mockReturnValue(status);
    expect(runBuildChecks(run)).toBe(status ?? 1);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
