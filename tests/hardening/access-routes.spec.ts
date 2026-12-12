import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import { semanticPageStatus } from './access-contract';
import { accessRoutes } from './access-routes';
import { scannerRoles, type ScannerRole } from './collection-matrix';

import type { PageGuard } from './access-contract';

const schema = z.array(
  z.object({
    role: z.enum(scannerRoles).exclude(['guest']),
    id: z.number(),
    cookie: z.string(),
  }),
);
const filename = path.resolve('.local', `access-scanner-${randomUUID()}.json`);
let fixture: z.infer<typeof schema>;
const staff = (role: ScannerRole) => ['moderator', 'artist', 'admin'].includes(role);
function command(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/access-scanner-fixtures.ts',
      action,
      filename,
    ],
    {
      timeout: 120000,
      stdio: 'pipe',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        NODE_OPTIONS: '--max-old-space-size=768',
        PAYLOAD_JOBS_AUTORUN: 'false',
      },
    },
  );
}
function expectedStatus(
  policy: (typeof accessRoutes)[number]['policy'],
  role: ScannerRole,
  method: string,
) {
  if (policy === 'capability') return [400];
  if (policy === 'webhook') return [403];
  if (policy === 'missing' || policy === 'disabled') return [404];
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) return [403];
  if (policy === 'payload-users')
    return method === 'OPTIONS' ? [200, 204] : [role === 'guest' ? 403 : 200];
  if (policy === 'missing-page') return [404];
  if (policy === 'private-missing-page') return role === 'guest' ? [303, 307] : [404];
  if (policy === 'onboarding') return [303, 307];
  if (policy === 'invalid') return [400];
  if (policy === 'redirect') return [302, 307];
  if (policy === 'csrf') return [404];
  if (policy === 'staff-login' && staff(role)) return [307];
  if (policy === 'staff-page') return staff(role) ? [200] : [302, 307];
  if (policy === 'member-page' && role === 'guest') return [303, 307];
  if (policy === 'member-api') return [role === 'guest' ? 401 : 200];
  if (policy === 'staff-api') return [role === 'guest' ? 401 : staff(role) ? 200 : 403];
  if (policy === 'editor-api') return [['artist', 'admin'].includes(role) ? 200 : 403];
  if (policy === 'private-missing') return [404];
  return [200];
}

function expectedPageGuard(
  route: (typeof accessRoutes)[number],
  role: ScannerRole,
  locale: string,
): PageGuard | undefined {
  if (
    route.policy === 'missing-page' ||
    (route.policy === 'private-missing-page' && role !== 'guest')
  )
    return { kind: 'missing' };
  if (
    (route.policy === 'member-page' || route.policy === 'private-missing-page') &&
    role === 'guest'
  )
    return { kind: 'redirect', target: `/${locale}/auth/login` };
  if (route.policy === 'onboarding')
    return { kind: 'redirect', target: role === 'guest' ? `/${locale}/auth/login` : `/${locale}` };
  if (route.policy === 'staff-page' && !staff(role))
    return { kind: 'redirect', target: role === 'guest' ? '/admin/login' : '/admin/unauthorized' };
  if (route.policy === 'staff-login' && staff(role)) return { kind: 'redirect', target: '/admin' };
}

test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'light-390') return;
  test.setTimeout(120000);
  await mkdir('.local', { recursive: true });
  command('create');
  fixture = schema.parse(JSON.parse(await readFile(filename, 'utf8')));
});
test.afterAll(async ({}, info) => {
  if (info.project.name !== 'light-390') return;
  test.setTimeout(120000);
  try {
    try {
      fixture ??= schema.parse(JSON.parse(await readFile(filename, 'utf8')));
    } catch {
      /* No synthetic account was persisted. */
    }
    if (fixture) command('delete');
  } finally {
    await rm(filename, { force: true });
  }
});

for (const role of scannerRoles) {
  test(`all page and handler files: ${role}`, async ({ request }, info) => {
    test.skip(info.project.name !== 'light-390', 'HTTP contracts need one viewport only.');
    test.setTimeout(600000);
    const cookie = fixture.find((user) => user.role === role)?.cookie.split(';')[0];
    const canonicalOrigin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
    const authenticatedHeaders = { ...(cookie ? { cookie } : {}), origin: canonicalOrigin };
    const identity = await request.get('/api/users/me', { headers: authenticatedHeaders });
    expect(identity.status(), `${role} fixture identity endpoint`).toBe(200);
    const current = z
      .object({ user: z.object({ id: z.number(), roles: z.array(z.string()) }).nullable() })
      .parse(await identity.json()).user;
    if (role === 'guest') expect(current).toBeNull();
    else {
      expect(current?.id, `${role} must authenticate as its own fixture`).toBe(
        fixture.find((actor) => actor.role === role)?.id,
      );
      expect(current?.roles).toEqual([role]);
    }
    await identity.dispose();
    const results: {
      source: string;
      path: string;
      method: string;
      status: number;
      expected: number[];
      semanticStatus: number;
    }[] = [];
    for (const route of accessRoutes) {
      for (const locale of route.path.includes('{locale}') ? ['ru', 'uk'] : ['ru']) {
        const localizedPath = route.path.replace('{locale}', locale);
        for (const method of route.methods) {
          const url = 'postPath' in route && method === 'POST' ? route.postPath : localizedPath;
          // Playwright's request client waits for the full body. Inspect the SSE handshake
          // and cancel the stream instead of waiting for the server to close it.
          if (route.policy === 'events') {
            const response = await fetch(new URL(url, canonicalOrigin), {
              method,
              redirect: 'manual',
              signal: AbortSignal.timeout(30000),
              headers: { ...authenticatedHeaders, accept: 'text/event-stream' },
            });
            await response.body?.cancel();
            const expected = expectedStatus(route.policy, role, method);
            const { status } = response;
            results.push({
              source: route.source,
              path: url,
              method,
              status,
              expected,
              semanticStatus: status,
            });
            expect.soft(expected, `${role}: ${method} ${url}`).toContain(status);
            expect.soft(response.headers.get('content-type')).toContain('text/event-stream');
            continue;
          }
          const response = await request.fetch(url, {
            method,
            maxRedirects: 0,
            timeout: 30000,
            headers: {
              ...(cookie ? { cookie } : {}),
              origin: ['GET', 'HEAD', 'OPTIONS'].includes(method)
                ? canonicalOrigin
                : 'https://foreign.invalid',
              'content-type': 'application/json',
            },
            ...(['GET', 'HEAD', 'OPTIONS'].includes(method) ? {} : { data: {} }),
          });
          const expected = expectedStatus(route.policy, role, method);
          const guard = method === 'GET' ? expectedPageGuard(route, role, locale) : undefined;
          const body =
            response.status() === 200 &&
            guard &&
            response.headers()['content-type']?.startsWith('text/html')
              ? await response.text()
              : '';
          const semanticStatus = semanticPageStatus(response.status(), body, guard);
          if (body && semanticStatus !== response.status()) {
            expect.soft(body).not.toContain('data-testid="admin-center"');
            if (cookie) expect.soft(body).not.toContain(cookie.slice(cookie.indexOf('=') + 1));
          }
          results.push({
            source: route.source,
            path: url,
            method,
            status: response.status(),
            expected,
            semanticStatus,
          });
          expect.soft(expected, `${role}: ${method} ${url}`).toContain(semanticStatus);
          const location = response.headers().location;
          if (location)
            expect
              .soft(
                new URL(location, env.NEXT_PUBLIC_SITE_URL).origin,
                `${method} ${url} redirects remain internal`,
              )
              .toBe(new URL(env.NEXT_PUBLIC_SITE_URL).origin);
          await response.dispose();
        }
      }
    }
    const fan = fixture.find((user) => user.role === 'fan');
    if (!fan) throw new Error('Missing synthetic fan');
    const deletion = await request.delete(`/api/users/${fan.id}`, {
      headers: {
        ...(cookie ? { cookie } : {}),
        origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin,
      },
    });
    expect
      .soft(deletion.status(), 'Native user deletion must use the formal account lifecycle')
      .toBe(403);
    await deletion.dispose();
    if (role === 'admin') {
      const preserved = await request.get(`/api/users/${fan.id}`, {
        headers: authenticatedHeaders,
      });
      expect.soft(preserved.status()).toBe(200);
      await preserved.dispose();
    }
    await info.attach(`access-${role}.json`, {
      body: JSON.stringify(results, null, 2),
      contentType: 'application/json',
    });
  });
}
