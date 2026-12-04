import { stripVTControlCharacters } from 'node:util';

/** @param {string} output */
export function hasBuildDiagnostic(output) {
  // Next uses a cross for explicitly disabled experimental options as well as errors.
  const plain = stripVTControlCharacters(output).replace(/^\s*⨯\s+preloadEntriesOnStart\s*$/gm, '');
  return (
    /^\s*(?:⚠|(?:\([^)]*\)\s*)?(?:\[[^\]]*\]\s*)?(?:DeprecationWarning|ExperimentalWarning|Warning)\b)/im.test(
      plain,
    ) ||
    /Compiled with warnings/i.test(plain) ||
    /^\s*(?:⨯|×|ERROR(?:\s|:)|ESLint:|Error:)/im.test(plain) ||
    /^\s*warn(?:ing)?\s*[-:]/im.test(plain) ||
    /^\s*\{\s*"level"\s*:\s*40\s*,/m.test(plain)
  );
}

/** @param {(args: string[]) => number | null} run */
export function runBuildChecks(run) {
  for (const args of [
    ['--import', 'tsx', 'scripts/generate-i18n.ts'],
    ['node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0'],
    ['node_modules/typescript/bin/tsc', '--noEmit'],
  ]) {
    const status = run(args);
    if (status !== 0) return status ?? 1;
  }
  return 0;
}
