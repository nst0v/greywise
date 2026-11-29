import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';

type CatalogResult = { ok: true } | { ok: false; issues: string[] };

export function flattenCatalog(value: unknown): { keys: Map<string, string>; issues: string[] } {
  const keys = new Map<string, string>();
  const issues: string[] = [];
  function collect(child: unknown, path: string) {
    if (typeof child === 'string') {
      if (!child.trim()) issues.push(`Empty translation: ${path}`);
      keys.set(path, child);
    } else if (!child || typeof child !== 'object' || Array.isArray(child)) {
      issues.push(`Expected a string or message object: ${path}`);
    } else {
      const entries = Object.entries(child);
      if (!entries.length) issues.push(`Empty message object: ${path}`);
      for (const [key, nested] of entries) collect(nested, path ? `${path}.${key}` : key);
    }
  }
  collect(value, '');
  return { keys, issues };
}

function messageSignature(message: string, key: string, issues: string[]): string {
  const placeholders = new Set<string>();
  const branches = new Set<string>();
  function visit(elements: MessageFormatElement[]) {
    for (const element of elements) {
      if (element.type === TYPE.literal || element.type === TYPE.pound) continue;
      placeholders.add(`${element.type}:${element.value}`);
      if (element.type === TYPE.tag) visit(element.children);
      if (element.type === TYPE.plural || element.type === TYPE.select) {
        const categories = Object.keys(element.options).sort();
        branches.add(
          `${element.type}:${element.value}:${element.type === TYPE.plural ? `${element.pluralType}:${element.offset}:` : ''}${categories.join(',')}`,
        );
        if (element.type === TYPE.plural && element.pluralType === 'cardinal') {
          for (const category of ['one', 'few', 'many', 'other']) {
            if (!categories.includes(category))
              issues.push(`Missing Slavic plural category ${category}: ${key}`);
          }
        }
        for (const option of Object.values(element.options)) visit(option.value);
      }
    }
  }
  try {
    visit(parse(message));
  } catch {
    issues.push(`Invalid ICU message: ${key}`);
  }
  return JSON.stringify({ placeholders: [...placeholders].sort(), branches: [...branches].sort() });
}

const russianOnlyWords =
  /(?<![\p{L}])(?:загрузить|настройки|подписка|обсуждения|сейчас|пожалуйста|отмена|сохранить|корзина)(?![\p{L}])/iu;

export function validateCatalogs(
  russian: unknown,
  ukrainian: unknown,
  targetLocale = 'uk',
): CatalogResult {
  const ru = flattenCatalog(russian);
  const uk = flattenCatalog(ukrainian);
  const issues = [...ru.issues, ...uk.issues];
  for (const key of ru.keys.keys()) {
    if (!uk.keys.has(key)) issues.push(`Missing Ukrainian key: ${key}`);
  }
  for (const [key, value] of uk.keys) {
    if (!ru.keys.has(key)) issues.push(`Unexpected Ukrainian key: ${key}`);
    if (targetLocale === 'uk' && /[ыэъё]/iu.test(value))
      issues.push(`Invalid Ukrainian characters: ${key}`);
    if (targetLocale === 'uk' && russianOnlyWords.test(value))
      issues.push(`Russian-only word in Ukrainian: ${key}`);
  }
  for (const [key, value] of ru.keys) {
    const translated = uk.keys.get(key);
    if (translated === undefined) continue;
    const signatureRu = messageSignature(value, `ru.${key}`, issues);
    const signatureUk = messageSignature(translated, `uk.${key}`, issues);
    if (signatureRu !== signatureUk)
      issues.push(`ICU placeholders or plural categories differ: ${key}`);
  }
  return issues.length ? { ok: false, issues } : { ok: true };
}

export function validateUsedKeys(keys: Iterable<string>, used: ReadonlySet<string>): string[] {
  return [...keys].filter((key) => !used.has(key)).map((key) => `Unused message key: ${key}`);
}
