import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { format, resolveConfig } from 'prettier';
import { z } from 'zod';

import { validateDemoCopy } from '../src/modules/demo/copy-validation';
import { ruThreads } from '../src/modules/demo/forum.ru';
import { moreThreads } from '../src/modules/demo/more-threads.ru';
import {
  applyAllowlist,
  auditReport,
  blindReview,
  suggestionReport,
} from '../src/modules/text-audit/report';
import { auditScreen, auditText } from '../src/modules/text-audit/rules';
import { catalogEntries, exportEntries, sourceEntries } from '../src/modules/text-audit/sources';
import { checkSpelling, spellingWords } from '../src/modules/text-audit/spelling';

import type { LocatedFinding } from '../src/modules/text-audit/report';
import type { TextEntry } from '../src/modules/text-audit/sources';

const root = path.resolve(import.meta.dirname, '..');
const markdownOptions = {
  ...(await resolveConfig(path.join(root, 'docs/text-audit-report.md'))),
  parser: 'markdown',
};
async function writeMarkdown(file: string, text: string) {
  await writeFile(path.join(root, file), await format(text, markdownOptions));
}
const args = process.argv.slice(2);
const exportFiles: string[] = [];
let suggest = false;
for (let index = 0; index < args.length; index++) {
  if (args[index] === '--suggest') suggest = true;
  else if (args[index] === '--export' && args[index + 1]) exportFiles.push(args[++index] as string);
  else throw new Error(`Unknown argument: ${args[index]}. Use --suggest or --export file.json.`);
}

const dictionarySchema = z.object({
  ru: z.array(z.object({ word: z.string(), reason: z.string() })),
  uk: z.array(z.object({ word: z.string(), reason: z.string() })),
});
const exceptionsSchema = z.array(
  z.object({
    file: z.string(),
    key: z.string(),
    rule: z.string(),
    text: z.string(),
    reason: z.string(),
  }),
);
const rewriteSchema = z.array(
  z.object({
    file: z.string(),
    key: z.string(),
    original: z.string(),
    alternatives: z.array(z.string().min(1)).min(2).max(3),
  }),
);
const sourceExclusions = z
  .array(z.object({ file: z.string(), reason: z.string().min(20) }))
  .parse(await json('config/text-source-exclusions.json'));

async function json(file: string): Promise<unknown> {
  return JSON.parse(await readFile(path.resolve(root, file), 'utf8')) as unknown;
}
async function files(directory: string): Promise<string[]> {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  const result: string[] = [];
  for (const entry of entries) {
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!['migrations', 'text-audit', 'testing'].includes(entry.name))
        result.push(...(await files(relative)));
    } else if (
      /\.(?:tsx?|json)$/u.test(entry.name) &&
      !/\.test\.|payload-types|^generated-/u.test(entry.name)
    )
      result.push(relative);
  }
  return result.sort();
}

const entries: TextEntry[] = [];
for (const locale of ['ru', 'uk'] as const) {
  for (const file of await files(`messages/${locale}`))
    entries.push(...catalogEntries(await json(file), file, locale));
}
for (const file of [...(await files('src')), ...(await files('scripts'))]) {
  if (
    !file.endsWith('.json') &&
    !file.endsWith('/text-audit.ts') &&
    !sourceExclusions.some((entry) => entry.file === file)
  )
    entries.push(...sourceEntries(await readFile(path.join(root, file), 'utf8'), file));
}
for (const file of exportFiles) entries.push(...exportEntries(await json(file), file));

const findings: LocatedFinding[] = [];
for (const entry of entries)
  for (const finding of auditText(entry.text, entry.locale, { styleExempt: entry.styleExempt }))
    findings.push({ ...entry, ...finding });

const screens = new Map<string, TextEntry[]>();
for (const entry of entries.filter((entry) => entry.file.startsWith('messages/'))) {
  const key = `${entry.locale}:${entry.screen}`;
  const list = screens.get(key) ?? [];
  list.push(entry);
  screens.set(key, list);
}
for (const list of screens.values()) {
  const first = list[0];
  if (!first || list.length < 2) continue;
  for (const finding of auditScreen(
    list.map(({ text }) => text),
    first.locale,
  )) {
    if (
      !findings.some(
        (existing) =>
          existing.screen === first.screen &&
          existing.locale === first.locale &&
          existing.rule === finding.rule,
      )
    )
      findings.push({ ...first, key: '[screen]', ...finding });
  }
}

const counterpart = new Map(
  entries
    .filter((entry) => entry.file.startsWith('messages/ru/'))
    .map((entry) => [`${entry.file.replace('/ru/', '/uk/')}#${entry.key}`, entry]),
);
for (const entry of entries.filter((entry) => entry.file.startsWith('messages/uk/'))) {
  if (
    entry.text.length > 20 &&
    /[а-яіїєґ]/iu.test(entry.text) &&
    counterpart.get(`${entry.file}#${entry.key}`)?.text === entry.text
  )
    findings.push({
      ...entry,
      rule: 'translation.identical',
      severity: 'warn',
      explanation: 'Both locales use the same long text.',
      suggestion:
        'Check whether this was intentionally written identically; translate from intent.',
    });
}

const dictionary = dictionarySchema.parse(await json('config/artist-dictionary.json'));
const misspellings = checkSpelling(entries, dictionary, root);
for (const entry of entries) {
  const unknown = [
    ...new Set(spellingWords(entry.text).filter((word) => misspellings[entry.locale].has(word))),
  ];
  if (unknown.length)
    findings.push({
      ...entry,
      rule: 'spelling.hunspell',
      severity: 'error',
      explanation: `Hunspell does not recognize: ${unknown.join(', ')}`,
      suggestion: `Check spelling: ${unknown.join(', ')}. Add only justified brand vocabulary or an exact intentional exception.`,
    });
}

const exceptions = exceptionsSchema.parse(await json('config/text-allowlist.json'));
applyAllowlist(findings, exceptions);
findings.sort(
  (a, b) =>
    Number(a.severity !== 'error') - Number(b.severity !== 'error') ||
    a.file.localeCompare(b.file) ||
    a.key.localeCompare(b.key) ||
    a.rule.localeCompare(b.rule),
);
let rewrites: z.infer<typeof rewriteSchema> = [];
try {
  rewrites = rewriteSchema.parse(await json('config/text-suggestions.json'));
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}
const activeRewrites = rewrites.filter((rewrite) =>
  findings.some(
    (finding) =>
      finding.file === rewrite.file &&
      finding.key === rewrite.key &&
      finding.text === rewrite.original,
  ),
);
const repetitionIssues = validateDemoCopy();
await writeMarkdown(
  'docs/text-audit-report.md',
  auditReport(entries, findings, activeRewrites, exportFiles, repetitionIssues),
);
const posts: TextEntry[] = [
  ...ruThreads.map((thread, index) => ({
    file: 'src/modules/demo/forum.ru.ts',
    key: `thread.${index}.body`,
    screen: 'demo/forum',
    locale: 'ru' as const,
    text: thread[2],
    seed: true,
    demo: true,
  })),
  ...moreThreads.map((thread, index) => ({
    file: 'src/modules/demo/more-threads.ru.ts',
    key: `thread.${index}.body`,
    screen: 'demo/forum',
    locale: 'ru' as const,
    text: thread[2],
    seed: true,
    demo: true,
  })),
];
await writeMarkdown('docs/text-blind-review.md', blindReview(entries, posts));
if (suggest) await writeMarkdown('docs/text-suggestions.md', suggestionReport(activeRewrites));

const errors = findings.filter((finding) => finding.severity === 'error' && !finding.intentional);
process.stdout.write(
  `Text audit: ${entries.length} strings, ${errors.length} errors, ${findings.filter((finding) => finding.severity === 'warn' && !finding.intentional).length} warnings. Report: docs/text-audit-report.md\n`,
);
if (errors.length || repetitionIssues.length) process.exitCode = 1;
