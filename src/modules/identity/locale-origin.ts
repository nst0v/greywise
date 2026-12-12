// The same local preview can be opened through a loopback name or address.
// Accept the alias only on the configured port and only for a same-host request.
const loopbacks = new Set(['localhost', '127.0.0.1', '[::1]']);

export function validLocaleOrigin(headers: Headers, siteUrl: string) {
  const origin = headers.get('origin');
  const site = new URL(siteUrl);
  if (origin === site.origin) return true;
  if (!origin || !loopbacks.has(site.hostname)) return false;
  try {
    const from = new URL(origin);
    return (
      from.origin === origin &&
      from.protocol === site.protocol &&
      from.port === site.port &&
      loopbacks.has(from.hostname) &&
      from.host === headers.get('host')
    );
  } catch {
    return false;
  }
}
