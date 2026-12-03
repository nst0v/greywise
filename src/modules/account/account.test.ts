import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { prepareAvatar } from './avatar';
import { signExportLink, verifyExportLink } from './export-token';
import { canDisconnect, deletionDue, nicknameSchema, nicknameSuggestions } from './policies';
import { onboardingSchema, profileSchema } from './schemas';
import { crc32, writeZip } from './zip';

describe('fan account policies', () => {
  it('normalizes bilingual nicknames and blocks reserved names and unsafe symbols', () => {
    expect(nicknameSchema.parse('  Їжачок.1_  ')).toBe('їжачок.1_');
    for (const value of [
      'admin',
      'ADMIN',
      'ＭＯＤＥＲＡＴＯＲ',
      'greywise',
      'support',
      'videos',
      'gallery',
      'map',
      'leaderboard',
      'abc/def',
      'a b',
      'a',
      'deleted_fan',
    ])
      expect(nicknameSchema.safeParse(value).success).toBe(false);
    expect(nicknameSuggestions(' імя / ')).toEqual(['імя_1', 'імя_2', 'імя_3']);
  });
  it('keeps at least one usable verified login method', () => {
    expect(canDisconnect({ email: true, telegram: false, vk: false }, 'email')).toBe(false);
    expect(canDisconnect({ email: true, telegram: true, vk: false }, 'email')).toBe(true);
    expect(canDisconnect({ email: false, telegram: true, vk: false }, 'vk')).toBe(true);
  });
  it('waits the full deletion grace period and ignores malformed dates', () => {
    const start = Date.parse('2026-01-01T00:00:00Z');
    expect(deletionDue(new Date(start).toISOString(), start + 30 * 86400000 - 1)).toBe(false);
    expect(deletionDue(new Date(start).toISOString(), start + 30 * 86400000)).toBe(true);
    expect(deletionDue('bad', start)).toBe(false);
    expect(deletionDue(null, start)).toBe(false);
  });
  it('requires both versioned consents and age confirmation while optional steps stay skippable', () => {
    const valid = {
      locale: 'uk',
      currency: 'UAH',
      interests: [],
      consentPd: true,
      consentRules: true,
      ageConfirmed: true,
      consentPdVersion: 'v1',
      consentRulesVersion: 'v1',
    };
    expect(onboardingSchema.safeParse(valid).success).toBe(true);
    for (const field of [
      'consentPd',
      'consentRules',
      'ageConfirmed',
      'consentPdVersion',
      'consentRulesVersion',
    ])
      expect(onboardingSchema.safeParse({ ...valid, [field]: undefined }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...valid, interests: ['music', 'unknown'] }).success).toBe(
      false,
    );
    expect(profileSchema.safeParse({ bio: 'a'.repeat(281) }).success).toBe(false);
    expect(profileSchema.safeParse({ pinnedBadges: [1, 2, 3, 4] }).success).toBe(false);
    expect(profileSchema.safeParse({ pinnedBadges: [1, 1] }).success).toBe(false);
    expect(profileSchema.safeParse({ roles: ['admin'] }).success).toBe(false);
    expect(profileSchema.safeParse({ timezone: 'Europe/Kyiv' }).success).toBe(true);
    expect(profileSchema.safeParse({ timezone: 'Mars/Olympus' }).success).toBe(false);
  });
});

describe('account export signed links', () => {
  const secret = 'test-export-secret-that-is-never-a-real-secret';
  const now = Date.parse('2026-01-01T00:00:00Z');
  it('binds a private key to its fan, rejects tampering and expires after 24 hours', () => {
    const token = signExportLink('exports/42/abcdef-1234.zip', 42, secret, now);
    expect(verifyExportLink(token, secret, now)?.userId).toBe(42);
    expect(verifyExportLink(token, secret, now + 86400000 - 1)).not.toBeNull();
    expect(verifyExportLink(token, secret, now + 86400000)).toBeNull();
    expect(verifyExportLink(`${token}a`, secret, now)).toBeNull();
    expect(verifyExportLink(token, 'wrong', now)).toBeNull();
    expect(
      verifyExportLink(signExportLink('exports/43/abcdef.zip', 42, secret, now), secret, now),
    ).toBeNull();
    expect(verifyExportLink('invalid', secret, now)).toBeNull();
  });
});

describe('bounded square avatar processing', () => {
  it('validates magic bytes and produces metadata-free WebP in both required sizes', async () => {
    const data = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#ccc' },
    })
      .png()
      .toBuffer();
    const file = { data, mimetype: 'image/png', size: data.length };
    const result = await prepareAvatar(file, { cropX: 100, cropY: 20, cropSize: 400 });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('Expected processed avatar');
    expect(await sharp(result.large).metadata()).toMatchObject({
      format: 'webp',
      width: 512,
      height: 512,
    });
    expect(await sharp(result.small).metadata()).toMatchObject({
      format: 'webp',
      width: 128,
      height: 128,
    });
    expect((await sharp(result.large).metadata()).exif).toBeUndefined();
    expect(await prepareAvatar({ ...file, mimetype: 'image/jpeg' }, {})).toEqual({
      ok: false,
      error: 'invalid_avatar',
    });
    expect(await prepareAvatar(file, { cropX: 700, cropY: 0, cropSize: 500 })).toEqual({
      ok: false,
      error: 'invalid_avatar',
    });
    expect(await prepareAvatar(file, { cropX: 1 })).toEqual({ ok: false, error: 'invalid_avatar' });
    expect(await prepareAvatar({ ...file, size: 2 * 1024 * 1024 + 1 }, {})).toEqual({
      ok: false,
      error: 'invalid_avatar',
    });
  });
});

describe('streamed ZIP export', () => {
  it('matches standard CRC32 and writes a real local record, data descriptor and central directory', async () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
    const directory = await mkdtemp(path.join(tmpdir(), 'greywiese-zip-test-'));
    try {
      const file = path.join(directory, 'export.zip');
      const size = await writeZip(file, [
        { name: 'account.json', data: [Buffer.from('{'), Buffer.from('}')] },
        { name: 'media/1.webp', data: [Buffer.from('media')] },
      ]);
      const bytes = await readFile(file);
      expect(size).toBe(bytes.length);
      expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
      expect(bytes.readUInt16LE(6)).toBe(0x808);
      expect(bytes.subarray(30, 42).toString()).toBe('account.json');
      expect(bytes.subarray(42, 44).toString()).toBe('{}');
      expect(bytes.readUInt32LE(44)).toBe(0x08074b50);
      expect(bytes.readUInt32LE(48)).toBe(crc32(Buffer.from('{}')));
      const end = bytes.length - 22;
      expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
      expect(bytes.readUInt16LE(end + 10)).toBe(2);
      expect(bytes.readUInt32LE(bytes.readUInt32LE(end + 16))).toBe(0x02014b50);
      await expect(
        writeZip(path.join(directory, 'unsafe.zip'), [{ name: '../secret', data: [] }]),
      ).rejects.toThrow('Invalid ZIP entry');
      await expect(
        writeZip(path.join(directory, 'duplicate.zip'), [
          { name: 'same', data: [] },
          { name: 'same', data: [] },
        ]),
      ).rejects.toThrow('Invalid ZIP entry');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
