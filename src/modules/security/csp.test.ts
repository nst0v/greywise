import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy } from './csp';

describe('content security policy', () => {
  it('requires a nonce for scripts and forbids event attributes and embedded objects', () => {
    const policy = contentSecurityPolicy('fresh-random-nonce', 'https://storage.invalid');
    expect(policy).toContain("script-src 'self' 'nonce-fresh-random-nonce' 'strict-dynamic'");
    expect(policy).toContain("script-src-attr 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(policy).toContain("connect-src 'self' https://storage.invalid");
    expect(policy).not.toContain('https://*');
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/u);
  });

  it('allows the dev compiler and websocket only in development', () => {
    expect(contentSecurityPolicy('dev', 'https://storage.invalid', true)).toContain(
      "'unsafe-eval'",
    );
    expect(contentSecurityPolicy('dev', 'https://storage.invalid', true)).toContain('ws: wss:');
    expect(contentSecurityPolicy('production', 'https://storage.invalid')).not.toContain('ws:');
  });

  it('only allows public map tiles as data, never as scripts or admin resources', () => {
    const policy = contentSecurityPolicy('public', 'https://storage.invalid');
    expect(policy.split('; ').filter((part) => part.includes('openfreemap'))).toEqual([
      "connect-src 'self' https://storage.invalid https://tiles.openfreemap.org",
    ]);
    expect(contentSecurityPolicy('admin', 'https://storage.invalid', false, true)).not.toContain(
      'openfreemap',
    );
  });

  it('scopes the existing pinned Payload editor assets to admin pages and permits same-origin preview', () => {
    const publicPolicy = contentSecurityPolicy('public', 'https://storage.invalid');
    const adminPolicy = contentSecurityPolicy('admin', 'https://storage.invalid', false, true);
    expect(publicPolicy).not.toContain('cdn.jsdelivr.net');
    expect(adminPolicy).toContain('https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/');
    expect(adminPolicy).toContain("frame-src 'self'");
    expect(adminPolicy).not.toContain('unsafe-eval');
  });
});
