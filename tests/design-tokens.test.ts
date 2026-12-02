import { describe, expect, it } from 'vitest';

import { checkDesignTokens, contrastRatio, findHardcodedStyles } from '../scripts/design-check';

describe('design system gates', () => {
  it('compares extracted tokens, source evidence, AA pairs and component styles', async () => {
    expect(await checkDesignTokens()).toEqual([]);
  });
  it('computes WCAG contrast and rejects malformed colors', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(contrastRatio('#e9e4dc', '#1f1d18')).toBeGreaterThan(13);
    expect(() => contrastRatio('transparent', '#ffffff')).toThrow();
  });
  it('detects hardcoded colors, fonts and radii but allows design tokens', () => {
    expect(findHardcodedStyles('color:#fff; border-radius:12px; font-family:Arial;')).toHaveLength(
      3,
    );
    expect(
      findHardcodedStyles(
        'color:var(--color-text); border-radius:var(--radius-card); font-family:var(--font-ui);',
      ),
    ).toEqual([]);
  });
});
