export type FilterRule = {
  pattern: string;
  kind: 'word' | 'phrase' | 'regex';
  severity: 'review' | 'block' | 'flag' | 'hide';
  category: string;
};
export type ModerationSignal = {
  code: string;
  category: string;
  severity: 'flag' | 'hide' | 'block';
};

const confusables: Record<string, string> = {
  a: 'а',
  c: 'с',
  e: 'е',
  o: 'о',
  p: 'р',
  x: 'х',
  y: 'у',
  k: 'к',
  m: 'м',
  t: 'т',
  b: 'в',
  h: 'н',
};
function normalizeSafetyInput(text: string): string {
  return text.normalize('NFKC').replace(/\p{Cf}/gu, '');
}
export function normalizeModerationText(text: string): string {
  return normalizeSafetyInput(text)
    .toLowerCase()
    .replace(/[’ʼ`]/gu, "'")
    .replace(/[aceopxykmtbh]/gu, (char) => confusables[char] ?? char)
    .replace(/(?<=[а-яіїєґ])0(?=[а-яіїєґ])/gu, 'о');
}
function escapePattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}
// Limit the executable grammar to one bounded repeat, without groups or backtracking alternatives.
export function safeFilterRegex(pattern: string): RegExp | null {
  if (pattern.length > 200 || /[()*+|]/u.test(pattern) || /\\[1-9]|\(\?/u.test(pattern))
    return null;
  const repeats = pattern.match(/\{\d+(?:,\d+)?\}|\?/gu) ?? [];
  if (
    /[{}]/u.test(pattern.replace(/\{\d+(?:,\d+)?\}/gu, '')) ||
    repeats.length > 1 ||
    repeats.some(
      (repeat) =>
        repeat !== '?' &&
        repeat
          .replace(/[{}]/gu, '')
          .split(',')
          .some((value) => Number(value) > 64),
    )
  )
    return null;
  try {
    return new RegExp(pattern, 'iu');
  } catch {
    return null;
  }
}
export function matchesFilter(body: string, filter: FilterRule): boolean {
  const text = normalizeModerationText(body).slice(0, 10000);
  const pattern = normalizeModerationText(filter.pattern);
  if (filter.kind === 'regex')
    return safeFilterRegex(filter.pattern)?.test(body.normalize('NFKC').slice(0, 10000)) ?? false;
  const words = pattern.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return false;
  const obfuscated = words
    .map((word) =>
      [...word.replace(/(.)\1+/gu, '$1')]
        .map((letter) => `${escapePattern(letter)}+`)
        .join('[\\s._*\\-]*'),
    )
    .join("[\\s._*'-]+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${obfuscated}(?![\\p{L}\\p{N}])`, 'u').test(text);
}
const piiPatterns = [
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/u,
  /\b\d{4}[ -]\d{6}\b/u,
  /(?:ул(?:ица)?\.?|вул(?:иця)?\.?|улица|проспект|провулок|переулок)\s+[\p{L} .'-]{2,45}[, ]+(?:д(?:ом)?\.?\s*)?\d{1,4}(?:\b|\/)/iu,
];
function containsPhone(text: string): boolean {
  const withoutDates = text.replace(
    /(?<!\d)\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?!\d)/gu,
    '#',
  );
  const candidates =
    withoutDates.match(/(?<![\p{L}\p{N}])\+?\d[\d ()-]*\d(?![\p{L}\p{N}])/gu) ?? [];
  return candidates.some((candidate) => {
    const digits = candidate.replace(/\D/gu, '').length;
    return digits >= 10 && digits <= 15;
  });
}
const linkPattern =
  /(?:https?:\/\/|www\.)[^\s<>]+|[\p{L}\p{N}-]+\.(?:[a-z]{2,24}|рф|укр)(?:\/[^\s<>]*)?/giu;
const shorteners = new Set([
  'bit.ly',
  't.co',
  'tinyurl.com',
  'goo.gl',
  'clck.ru',
  'cutt.ly',
  'is.gd',
  'buff.ly',
  'rb.gy',
  'shorturl.at',
  'ow.ly',
]);
export function detectTextSignals(
  body: string,
  filters: readonly FilterRule[],
  linksAllowed: boolean,
): ModerationSignal[] {
  const signals: ModerationSignal[] = [];
  for (const filter of filters) {
    if (filter.kind === 'regex' && !safeFilterRegex(filter.pattern)) {
      signals.push({ code: 'invalidFilter', category: filter.category, severity: 'flag' });
      continue;
    }
    if (!matchesFilter(body, filter)) continue;
    signals.push({
      code: 'wordFilter',
      category: filter.category,
      severity: filter.severity === 'review' ? 'flag' : filter.severity,
    });
  }
  const normalizedBody = normalizeSafetyInput(body);
  if (piiPatterns.some((pattern) => pattern.test(normalizedBody)) || containsPhone(normalizedBody))
    signals.push({ code: 'personalData', category: 'doxxing', severity: 'hide' });
  const links = normalizedBody.match(linkPattern) ?? [];
  if (links.length && !linksAllowed)
    signals.push({ code: 'newAccountLinks', category: 'spam', severity: 'hide' });
  if (
    links.some((link) => {
      try {
        const hostname = new URL(
          /^https?:\/\//iu.test(link) ? link : `https://${link}`,
        ).hostname.toLowerCase();
        return [...shorteners].some(
          (shortener) => hostname === shortener || hostname.endsWith(`.${shortener}`),
        );
      } catch {
        return true;
      }
    })
  )
    signals.push({ code: 'shortener', category: 'scam', severity: 'hide' });
  return signals;
}
