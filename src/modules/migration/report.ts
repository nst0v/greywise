import type { ImportReport } from './importer';

export function migrationReportMarkdown(report: ImportReport, source: string): string {
  const safe = (value: string) => value.replace(/[`\r\n]/gu, ' ');
  return [
    `## ${new Date().toISOString()} — ${report.dryRun ? 'dry-run' : 'draft import'}`,
    '',
    `Source: \`${safe(source)}\`. Default locale: ru. No item was published.`,
    '',
    `Created/planned: ${report.created.length}; updated: ${report.updated.length}; skipped: ${report.skipped.length}; failed: ${report.failed.length}; redirect rules: ${report.redirects.length}.`,
    '',
    ...report.created.map((url) => `- Created${report.dryRun ? ' (planned)' : ''}: ${safe(url)}`),
    ...report.updated.map((url) => `- Updated draft: ${safe(url)}`),
    ...report.skipped.map((entry) => `- Skipped: ${safe(entry)}`),
    ...report.failed.map((entry) => `- Failed: ${safe(entry.url)} — ${safe(entry.error)}`),
    ...report.warnings.flatMap((entry) =>
      entry.messages.map((message) => `- Review ${safe(entry.url)}: ${safe(message)}`),
    ),
    ...report.redirects.map(
      (entry) =>
        `- Pending 301: \`${safe(entry.fromPath)}\` → \`${safe(entry.toPath)}\` (apex and www; activates after target publication)`,
    ),
    '',
  ].join('\n');
}
