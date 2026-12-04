import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';

import { legacyHosts } from './source';

const userAgent = 'Codex-greywiese-migration/1.0';
const maxBytes = 10 * 1024 * 1024;
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 6) {
    const [first = 0, second = 0] = address
      .split(':')
      .slice(0, 2)
      .map((part) => parseInt(part || '0', 16));
    // Refuse transition, protocol-assignment and documentation ranges within global unicast.
    return (
      first >= 0x2000 &&
      first <= 0x3fff &&
      !(first === 0x2001 && (second <= 0x1ff || second === 0xdb8)) &&
      first !== 0x2002 &&
      !(first === 0x3fff && second <= 0xfff)
    );
  }
  if (isIP(address) !== 4) return false;
  const [a = 0, b = 0, c = 0] = address.split('.').map(Number);
  return (
    ![0, 10, 127].includes(a) &&
    a < 224 &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && (b === 168 || (b === 0 && [0, 2].includes(c)))) &&
    !(a === 198 && b === 51 && c === 100) &&
    !(a === 203 && b === 0 && c === 113) &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 198 && [18, 19].includes(b))
  );
}
export function validateRemoteUrl(input: string, hosts: readonly string[]): URL {
  const url = new URL(input);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443') ||
    !hosts.includes(url.hostname) ||
    isIP(url.hostname)
  )
    throw new Error(`Remote host is not allowed: ${url.hostname}`);
  return url;
}
export async function fetchMigrationBytes(
  input: string,
  hosts: readonly string[],
  redirects = 0,
): Promise<Buffer> {
  if (redirects > 5) throw new Error('Too many redirects.');
  const url = validateRemoteUrl(input, hosts);
  const addresses = await lookup(url.hostname, { all: true });
  const address = addresses[0];
  if (!address || addresses.some((entry) => !isPublicAddress(entry.address)))
    throw new Error('Private or reserved DNS addresses are refused.');
  const result = await new Promise<{ status: number; location?: string; bytes: Buffer }>(
    (resolve, reject) => {
      const req = request(
        url,
        {
          method: 'GET',
          family: address.family,
          headers: { 'User-Agent': userAgent, Accept: '*/*' },
          lookup: (_hostname, _options, callback) =>
            callback(null, address.address, address.family),
        },
        (response) => {
          const chunks: Buffer[] = [];
          let size = 0;
          response.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxBytes) {
              response.destroy(new Error('Response exceeds 10 MiB.'));
              return;
            }
            chunks.push(chunk);
          });
          response.on('error', reject);
          response.on('end', () =>
            resolve({
              status: response.statusCode ?? 0,
              location: response.headers.location,
              bytes: Buffer.concat(chunks),
            }),
          );
        },
      );
      req.setTimeout(20_000, () => req.destroy(new Error('Migration request timed out.')));
      req.on('error', reject);
      req.end();
    },
  );
  if ([301, 302, 303, 307, 308].includes(result.status) && result.location)
    return fetchMigrationBytes(new URL(result.location, url).href, hosts, redirects + 1);
  if (result.status !== 200) throw new Error(`HTTP ${result.status}: ${url.pathname}`);
  return result.bytes;
}

export function robotsAllows(robots: string, pathname: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let group = { agents: [] as string[], rules: [] as { allow: boolean; path: string }[] };
  for (const raw of robots.split(/\r?\n/u)) {
    const line = raw.split('#')[0]?.trim() ?? '';
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (group.rules.length) {
        groups.push(group);
        group = { agents: [], rules: [] };
      }
      group.agents.push(value.toLowerCase());
    } else if (['allow', 'disallow'].includes(key) && value && group.agents.length)
      group.rules.push({ allow: key === 'allow', path: value });
  }
  groups.push(group);
  const specific = groups.filter((entry) =>
    entry.agents.some((agent) => agent !== '*' && userAgent.toLowerCase().includes(agent)),
  );
  const applicable = specific.length
    ? specific
    : groups.filter((entry) => entry.agents.includes('*'));
  const rules = applicable
    .flatMap((entry) => entry.rules)
    .filter((rule) => {
      const expression = rule.path
        .split('*')
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
        .join('.*')
        .replace(/\\\$$/u, '$');
      return new RegExp(`^${expression}`, 'u').test(pathname);
    })
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return rules[0]?.allow ?? true;
}
const robotsCache = new Map<string, string>();
export async function assertCrawlAllowed(input: string): Promise<void> {
  const url = validateRemoteUrl(input, legacyHosts);
  let robots = robotsCache.get(url.origin);
  if (robots === undefined) {
    robots = (await fetchMigrationBytes(`${url.origin}/robots.txt`, legacyHosts)).toString('utf8');
    robotsCache.set(url.origin, robots);
  }
  if (!robotsAllows(robots, `${url.pathname}${url.search}`))
    throw new Error(
      `robots.txt forbids Codex at ${url.origin}${url.pathname}; use an owner-supplied export.`,
    );
}
