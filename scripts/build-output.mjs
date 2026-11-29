import { stripVTControlCharacters } from 'node:util';

/** @param {string} output */
export function hasBuildDiagnostic(output) {
  const plain = stripVTControlCharacters(output);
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
