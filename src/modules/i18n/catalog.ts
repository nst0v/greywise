type CatalogResult = { ok: true } | { ok: false; issues: string[] };

function collectKeys(value: unknown, path: string, keys: Map<string, string>, issues: string[]) {
  if (typeof value === 'string') {
    if (!value.trim()) issues.push(`Empty translation: ${path}`);
    keys.set(path, value);
    return;
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    issues.push(`Expected a string or message object: ${path}`);
    return;
  }

  const entries = Object.entries(value);
  if (!entries.length) issues.push(`Empty message object: ${path}`);
  for (const [key, child] of entries) {
    collectKeys(child, path ? `${path}.${key}` : key, keys, issues);
  }
}

export function validateCatalogs(russian: unknown, ukrainian: unknown): CatalogResult {
  const issues: string[] = [];
  const ru = new Map<string, string>();
  const uk = new Map<string, string>();
  collectKeys(russian, '', ru, issues);
  collectKeys(ukrainian, '', uk, issues);

  for (const key of ru.keys()) {
    if (!uk.has(key)) issues.push(`Missing Ukrainian key: ${key}`);
  }
  for (const [key, value] of uk) {
    if (!ru.has(key)) issues.push(`Unexpected Ukrainian key: ${key}`);
    if (/[ыэъё]/iu.test(value)) issues.push(`Invalid Ukrainian characters: ${key}`);
  }

  return issues.length ? { ok: false, issues } : { ok: true };
}
