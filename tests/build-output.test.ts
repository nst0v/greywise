import { describe, expect, it } from 'vitest';

import { hasBuildDiagnostic } from '../scripts/build-output.mjs';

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
