import type { TextEntry } from './sources';
import type { TextFinding } from './types';

export type LocatedFinding = TextFinding & Omit<TextEntry, 'text'> & { intentional?: string };
export type Rewrite = { file: string; key: string; original: string; alternatives: string[] };
export type TextException = {
  file: string;
  key: string;
  rule: string;
  text: string;
  reason: string;
};

export function suggestionReport(rewrites: Rewrite[]): string {
  return [
    '# Suggested lines for editorial review',
    '',
    'Provisional neutral alternatives, **pending samples**. No rewrite is applied. These suggestions do not replace the error/warning counts in `text-audit-report.md`.',
    '',
    ...rewrites
      .slice(0, 50)
      .flatMap((rewrite) => [
        `## ${cell(rewrite.file)} — ${cell(rewrite.key)}`,
        '',
        `Original: ${cell(rewrite.original)}`,
        '',
        ...rewrite.alternatives.map((alternative) => `- ${cell(alternative)}`),
        '',
      ]),
    '',
  ].join('\n');
}

export function applyAllowlist(findings: LocatedFinding[], exceptions: TextException[]) {
  for (const exception of exceptions) {
    if (exception.reason.trim().length < 20)
      throw new Error(
        `Allowlist entry needs a written justification: ${exception.file}#${exception.key}`,
      );
    if (exception.rule.startsWith('leftover.')) throw new Error('Leftovers cannot be allowlisted.');
    const matches = findings.filter(
      (finding) =>
        finding.file === exception.file &&
        finding.key === exception.key &&
        finding.rule === exception.rule &&
        finding.text === exception.text,
    );
    if (!matches.length)
      throw new Error(`Stale allowlist entry: ${exception.file}#${exception.key}`);
    for (const match of matches) match.intentional = exception.reason;
  }
  return findings;
}

function cell(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('|', '\\|')
    .replaceAll('\n', '<br>');
}

export function auditReport(
  entries: TextEntry[],
  findings: LocatedFinding[],
  rewrites: Rewrite[],
  exportFiles: string[],
  repetitionIssues: string[],
): string {
  const errors = findings.filter((finding) => finding.severity === 'error' && !finding.intentional);
  const warnings = findings.filter(
    (finding) => finding.severity === 'warn' && !finding.intentional,
  );
  const lines = [
    '# Text audit',
    '',
    `Scanned ${entries.length} strings. Errors: **${errors.length}**. Warnings awaiting editorial review: **${warnings.length}**. Intentional: **${findings.filter((finding) => finding.intentional).length}**.`,
    '',
    'Voice status: **pending samples**. A clean tool result does not prove a human voice. No automated rewrite is applied.',
    '',
    'Scope: committed catalogs, source delivery copy (email and Telegram), admin labels, seed/demo literals. Spelling: native Hunspell ru_RU + uk_UA with justified artist dictionary. Style is advisory; placeholders/untranslated markers block publication.',
    '',
    exportFiles.length
      ? `Additional JSON exports: ${exportFiles.map(cell).join(', ')}.`
      : 'No live CMS export supplied. Exported posts/courses/pages/FAQ, SEO and alt fields can be added with `--export path.json`; the working database was not read.',
    '',
    'Triage: each unacknowledged warning below needs a context decision from the editor. Heuristic signals are not confirmed defects. Exact intentional exceptions include their written reason; no blanket rule suppression is used.',
    '',
    repetitionIssues.length
      ? `Demo repetition: **failed** (${repetitionIssues.length}).`
      : 'Demo repetition thresholds: **passed** for authored fixture passages. Shared functional notices reused by generated records are counted once; this does not certify every rendered database record.',
    ...repetitionIssues.map((issue) => `- ${cell(issue)}`),
    '',
    'The blind set is in `docs/text-blind-review.md`. The artist/editor score and ten-screen read-aloud review remain pending.',
    '',
  ];
  const grouped = new Map<string, LocatedFinding[]>();
  for (const finding of findings) {
    const list = grouped.get(finding.screen) ?? [];
    list.push(finding);
    grouped.set(finding.screen, list);
  }
  for (const [screen, list] of [...grouped].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(
      `## ${cell(screen)}`,
      '',
      '| File / key | Locale | Rule | Severity | Text | Suggestion / triage |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const finding of list)
      lines.push(
        `| ${cell(`${finding.file}#${finding.key}`)} | ${finding.locale} | ${finding.rule} | ${finding.severity} | ${cell(finding.text)} | ${cell(finding.suggestion)} ${finding.intentional ? `Intentional: ${cell(finding.intentional)}` : 'Pending editor review.'} |`,
      );
    lines.push('');
  }
  lines.push(
    '## Alternatives for editorial review',
    '',
    'Provisional suggestions, pending samples. These lines are never written back to source or published content.',
    '',
  );
  for (const rewrite of rewrites.slice(0, 50)) {
    lines.push(
      `### ${cell(rewrite.file)} — ${cell(rewrite.key)}`,
      '',
      `Original: ${cell(rewrite.original)}`,
      '',
      ...rewrite.alternatives.map((alternative) => `- ${cell(alternative)}`),
      '',
    );
  }
  if (!rewrites.length) lines.push('No curated alternatives recorded yet.');
  return lines.join('\n') + '\n';
}

export function blindReview(entries: TextEntry[], posts: TextEntry[], seed = 1704): string {
  let state = seed;
  function shuffle<T>(input: T[]): T[] {
    const output = [...input];
    for (let index = output.length - 1; index > 0; index--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const position = state % (index + 1);
      [output[index], output[position]] = [output[position] as T, output[index] as T];
    }
    return output;
  }
  const ui = shuffle(
    entries.filter(
      (entry) =>
        entry.file.startsWith('messages/') && !/emails|telegram|admin|seo/u.test(entry.file),
    ),
  );
  const picked = [...ui.slice(0, 30), ...shuffle(posts).slice(0, 10)];
  const lines = [
    '# Blind voice review',
    '',
    `Sampling seed: ${seed}. Status: **not reviewed**. No artist score is recorded.`,
    '',
    'Give the numbered text section to the artist/editor without the answer key or audit report. For each item score “sounds like us” from 0 to 10. Record the reviewer/date and all 40 scores separately. Acceptance requires a mean of at least 8/10; the automated audit cannot award it.',
    '',
    ...picked.flatMap((entry, index) => [
      `## ${index + 1} · ${entry.locale}`,
      '',
      entry.text.replaceAll('\n', '  \n'),
      '',
      'Score: ____ / 10',
      '',
    ]),
    '## Answer key — keep separate during review',
    '',
    ...picked.map((entry, index) => `${index + 1}. ${entry.file}#${entry.key}`),
    '',
  ];
  return lines.join('\n');
}
