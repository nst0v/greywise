import { readFile } from 'node:fs/promises';

import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

describe('the actual JSX localization rule', () => {
  it('rejects the committed hardcoded JSX fixture', async () => {
    const eslint = new ESLint();
    const fixture = await readFile(
      new URL('./fixtures/hardcoded-jsx.tsx', import.meta.url),
      'utf8',
    );
    const results = await eslint.lintText(fixture, {
      filePath: 'src/components/ui/lint-proof.tsx',
    });
    const messages = results.flatMap((result) => result.messages);

    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ruleId: 'i18next/no-literal-string', severity: 2 }),
      ]),
    );
  }, 30_000);

  it('accepts catalog-provided JSX content', async () => {
    const eslint = new ESLint();
    const results = await eslint.lintText(
      'export function TranslatedFixture({ text }: { text: string }) { return <p>{text}</p>; }',
      { filePath: 'src/components/ui/lint-proof.tsx' },
    );

    expect(results.flatMap((result) => result.messages)).toEqual([]);
  }, 30_000);

  it('rejects untranslated accessible names', async () => {
    const eslint = new ESLint();
    const results = await eslint.lintText(
      'export function LabelFixture() { return <button aria-label="Untranslated" />; }',
      { filePath: 'src/components/ui/lint-proof.tsx' },
    );

    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([expect.objectContaining({ ruleId: 'i18next/no-literal-string' })]),
    );
  }, 30_000);
});
