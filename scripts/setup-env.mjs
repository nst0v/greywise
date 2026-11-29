import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
// A Compose bootstrap adopts the checkout owner's UID instead of assuming UID 1000.
const owner = statSync(root);
if (process.getuid?.() === 0 && owner.uid !== 0) {
  process.setgid(owner.gid);
  process.setuid(owner.uid);
}
const envPath = `${root}.env`;
const secret = (bytes = 32) => randomBytes(bytes).toString('hex');
let content = readFileSync(existsSync(envPath) ? envPath : `${root}.env.example`, 'utf8');
const get = (key) => parseEnv(content)[key] ?? '';
const set = (key, value) => {
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  content = pattern.test(content)
    ? content.replace(pattern, `${key}=${value}`)
    : `${content}\n${key}=${value}\n`;
};
for (const key of ['PAYLOAD_SECRET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) {
  if (!get(key)) set(key, secret(key === 'S3_ACCESS_KEY_ID' ? 12 : 32));
}
let database;
try {
  database = new URL(get('DATABASE_URI'));
  if (!['postgres:', 'postgresql:'].includes(database.protocol)) throw new Error();
} catch {
  // Native URL errors include their input, which may contain database credentials.
  throw new Error('DATABASE_URI must be a valid PostgreSQL URL. Check .env.example.');
}
if (['CHANGE_ME', 'greywiese'].includes(database.password)) {
  database.password = secret(24);
  set('DATABASE_URI', database.toString());
}
mkdirSync(`${root}.local`, { recursive: true, mode: 0o700 });
writeFileSync(envPath, content, { mode: 0o600 });
chmodSync(envPath, 0o600);
for (const [name, value] of Object.entries({
  'postgres-password': decodeURIComponent(database.password),
  's3-access-key': get('S3_ACCESS_KEY_ID'),
  's3-secret-key': get('S3_SECRET_ACCESS_KEY'),
})) {
  const target = `${root}.local/${name}`;
  writeFileSync(target, value, { mode: 0o600 });
  chmodSync(target, 0o600);
}
console.info('Local environment ready (.env and .local/; secrets are never printed).');
