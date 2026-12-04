import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import manifest from '../docs/design-tokens-extracted.json';

export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error(`Expected six-digit color: ${hex}`);
    const channels = [1, 3, 5].map((offset) => {
      const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return (channels[0] ?? 0) * 0.2126 + (channels[1] ?? 0) * 0.7152 + (channels[2] ?? 0) * 0.0722;
  };
  const values = [luminance(foreground), luminance(background)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

export function findHardcodedStyles(source: string): string[] {
  const patterns = [
    /#[\da-f]{3,4}(?:[\da-f]{2}){0,2}\b/gi,
    /\b(?:rgb|rgba|hsl|hsla|oklch)\(/g,
    /border-radius\s*:(?!\s*(?:var\(|0\b|inherit\b|initial\b))[^;\n}]+/g,
    /\bborderRadius\s*:(?!\s*(?:['"]?var\(|0\b))[^,\n}]+/g,
    /font-family\s*:(?!\s*(?:var\(|inherit\b))[^;\n}]+/g,
    /\bfont-(?:sans|serif|mono|inter|poppins)\b/g,
  ];
  return patterns.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[0]));
}

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(
    entries.map(async (entry) => {
      const path = `${directory}/${entry.name}`;
      return entry.isDirectory() ? sourceFiles(path) : /\.(?:tsx?|css)$/.test(path) ? [path] : [];
    }),
  );
  return paths.flat();
}

export async function checkDesignTokens(root = process.cwd()): Promise<string[]> {
  const errors: string[] = [];
  const tokens = await readFile(resolve(root, 'src/styles/tokens.css'), 'utf8');
  const readToken = (token: string) =>
    tokens.match(new RegExp(`${token}:\\s*([^;]+);`))?.[1]?.trim();
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/\s/g, '')
      .replace(/(?<=[(,])0\./g, '.');
  const referencePath = resolve(root, manifest.source);
  const reference = existsSync(referencePath) ? await readFile(referencePath, 'utf8') : undefined;
  if (reference && createHash('sha256').update(reference).digest('hex') !== manifest.sha256)
    errors.push('Reference snapshot changed: re-extract and review the manifest.');
  for (const { token, value, evidence } of manifest.values) {
    const actual = readToken(token);
    if (!actual || normalize(actual) !== normalize(value))
      errors.push(`${token}: expected ${value}, got ${actual}`);
    if (reference && !reference.includes(evidence))
      errors.push(`${token}: source evidence is missing.`);
  }
  const pairs = [
    ...['paper', 'paper-2', 'peach', 'cream', 'film', 'placeholder'].flatMap((surface) =>
      ['text-0', 'text-1', 'text-2'].map((text) => [text, surface] as const),
    ),
    ['on-olive', 'olive'],
    ['on-olive', 'olive-2'],
    ['on-ink', 'ink'],
    ['white', 'accent'],
    ...['night-paper', 'night-paper-2', 'night-peach'].flatMap((surface) =>
      ['cream', 'night-muted'].map((text) => [text, surface] as const),
    ),
  ];
  for (const [text, surface] of pairs) {
    const foreground = readToken(`--color-${text}`);
    const background = readToken(`--color-${surface}`);
    if (!foreground || !background || contrastRatio(foreground, background) < 4.5)
      errors.push(`AA contrast failed: ${text} on ${surface}.`);
  }
  const paths = (
    await Promise.all([
      sourceFiles(resolve(root, 'src/components')),
      sourceFiles(resolve(root, 'src/styles')),
    ])
  ).flat();
  for (const path of paths) {
    if (path.endsWith('/tokens.css')) continue;
    for (const match of findHardcodedStyles(await readFile(path, 'utf8')))
      errors.push(`${path.slice(root.length + 1)}: hardcoded style ${match}`);
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const errors = await checkDesignTokens();
  if (errors.length) {
    process.stderr.write(`${errors.join('\n')}\n`);
    process.exitCode = 1;
  } else
    process.stdout.write(
      'Design tokens match the extracted snapshot; AA palette and source-style checks passed.\n',
    );
}
