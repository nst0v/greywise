import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

import { afterEach, describe, expect, it } from 'vitest';

const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
const fixtureDirectories: string[] = [];

async function createFixture(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'greywiese-bootstrap-'));
  fixtureDirectories.push(directory);
  await mkdir(join(directory, 'scripts'));
  await copyFile(
    join(sourceRoot, 'scripts/setup-env.mjs'),
    join(directory, 'scripts/setup-env.mjs'),
  );
  await copyFile(join(sourceRoot, '.env.example'), join(directory, '.env.example'));
  return directory;
}

function bootstrap(directory: string) {
  return spawnSync(process.execPath, ['scripts/setup-env.mjs'], {
    cwd: directory,
    encoding: 'utf8',
  });
}

afterEach(async () => {
  await Promise.all(
    fixtureDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

describe('local environment bootstrap', () => {
  it('generates independent secrets, restricts permissions and remains idempotent', async () => {
    const directory = await createFixture();
    const result = bootstrap(directory);
    expect(result.status).toBe(0);
    const content = await readFile(join(directory, '.env'), 'utf8');
    const settings = parseEnv(content);
    const payloadSecret = settings.PAYLOAD_SECRET;
    const accessKey = settings.S3_ACCESS_KEY_ID;
    const storageSecret = settings.S3_SECRET_ACCESS_KEY;
    expect(payloadSecret).toMatch(/^[0-9a-f]{64}$/u);
    expect(accessKey).toMatch(/^[0-9a-f]{24}$/u);
    expect(storageSecret).toMatch(/^[0-9a-f]{64}$/u);
    expect(payloadSecret).not.toBe(storageSecret);
    const database = new URL(settings.DATABASE_URI ?? '');
    expect(database.password).toMatch(/^[0-9a-f]{48}$/u);
    expect(await readFile(join(directory, '.local/postgres-password'), 'utf8')).toBe(
      database.password,
    );
    expect(await readFile(join(directory, '.local/s3-access-key'), 'utf8')).toBe(accessKey);
    expect(await readFile(join(directory, '.local/s3-secret-key'), 'utf8')).toBe(storageSecret);
    for (const secret of [payloadSecret, accessKey, storageSecret, database.password]) {
      expect(result.stdout + result.stderr).not.toContain(secret);
    }
    expect((await stat(join(directory, '.local'))).mode & 0o777).toBe(0o700);
    for (const path of [
      '.env',
      '.local/postgres-password',
      '.local/s3-access-key',
      '.local/s3-secret-key',
    ]) {
      expect((await stat(join(directory, path))).mode & 0o777).toBe(0o600);
    }
    expect(bootstrap(directory).status).toBe(0);
    expect(await readFile(join(directory, '.env'), 'utf8')).toBe(content);
    const independentDirectory = await createFixture();
    expect(bootstrap(independentDirectory).status).toBe(0);
    const independent = parseEnv(await readFile(join(independentDirectory, '.env'), 'utf8'));
    expect(independent.PAYLOAD_SECRET).not.toBe(payloadSecret);
    expect(independent.S3_ACCESS_KEY_ID).not.toBe(accessKey);
    expect(independent.S3_SECRET_ACCESS_KEY).not.toBe(storageSecret);
    expect(new URL(independent.DATABASE_URI ?? '').password).not.toBe(database.password);
  });

  it('preserves quoted credentials and decodes the database password for PostgreSQL', async () => {
    const directory = await createFixture();
    const example = await readFile(join(directory, '.env.example'), 'utf8');
    const databasePassword = randomBytes(24).toString('hex');
    const databaseUri = `postgresql://greywiese:${databasePassword}%21@127.0.0.1:5432/greywiese`;
    const secret = randomBytes(32).toString('hex');
    const content = example
      .replace(/^DATABASE_URI=.*$/mu, `DATABASE_URI="${databaseUri}"`)
      .replace(/^S3_SECRET_ACCESS_KEY=.*$/mu, `S3_SECRET_ACCESS_KEY='${secret}'`);
    await writeFile(join(directory, '.env'), content);
    const result = bootstrap(directory);
    expect(result.status).toBe(0);
    expect(parseEnv(await readFile(join(directory, '.env'), 'utf8')).DATABASE_URI).toBe(
      databaseUri,
    );
    expect(await readFile(join(directory, '.local/postgres-password'), 'utf8')).toBe(
      `${databasePassword}!`,
    );
    expect(await readFile(join(directory, '.local/s3-secret-key'), 'utf8')).toBe(secret);
    expect(result.stdout + result.stderr).not.toContain(databasePassword);
    expect(result.stdout + result.stderr).not.toContain(secret);
  });

  it('fails malformed database configuration without disclosing the URL or its secret', async () => {
    const directory = await createFixture();
    const secret = randomBytes(24).toString('hex');
    const example = await readFile(join(directory, '.env.example'), 'utf8');
    await writeFile(
      join(directory, '.env'),
      example.replace(/^DATABASE_URI=.*$/mu, `DATABASE_URI=invalid-database-url-${secret}`),
    );
    const result = bootstrap(directory);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('DATABASE_URI must be a valid PostgreSQL URL');
    expect(result.stdout + result.stderr).not.toContain(secret);
    expect(result.stdout + result.stderr).not.toContain('invalid-database-url-');
  });
});
