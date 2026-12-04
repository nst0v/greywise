import { describe, expect, it } from 'vitest';

import { applyAllowlist, auditReport, blindReview } from './report';

import type { LocatedFinding } from './report';

const finding: LocatedFinding = {
  file: 'messages/ru/test.json',
  key: 'title',
  screen: 'test',
  locale: 'ru',
  seed: false,
  demo: false,
  rule: 'style.stock',
  severity: 'warn',
  text: 'Уникальный опыт',
  explanation: 'A cliché',
  suggestion: 'Name the action.',
};

describe('text report', () => {
  it('requires exact text and a written reason for each intentional exception', () => {
    expect(() => applyAllowlist([{ ...finding }], [{ ...finding, reason: 'ok' }])).toThrow(
      'justification',
    );
    expect(() =>
      applyAllowlist(
        [{ ...finding }],
        [{ ...finding, text: 'Another text', reason: 'This is a documented quotation.' }],
      ),
    ).toThrow('Stale');
    const results = applyAllowlist(
      [{ ...finding }],
      [{ ...finding, reason: 'A literal quoted title approved by the editor.' }],
    );
    expect(results[0]?.intentional).toBeTruthy();
  });
  it('never allows leftovers to be hidden', () => {
    expect(() =>
      applyAllowlist(
        [],
        [
          {
            ...finding,
            rule: 'leftover.placeholder',
            reason: 'This would still be a broken published string.',
          },
        ],
      ),
    ).toThrow('cannot be allowlisted');
  });
  it('keeps warnings visibly unreviewed and escapes table separators', () => {
    const report = auditReport([], [{ ...finding, text: 'one | two' }], [], [], []);
    expect(report).toContain('one \\| two');
    expect(report).toContain('Pending editor review.');
  });
  it('generates the same blind set without exposing rule hints', () => {
    const entry = { ...finding, text: 'Привет' };
    expect(blindReview([entry], [entry])).toBe(blindReview([entry], [entry]));
    expect(blindReview([entry], [entry])).not.toContain('style.stock');
  });
});
