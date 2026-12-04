import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret() {
  const bytes = randomBytes(20);
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  return (
    bits
      .match(/.{5}/gu)
      ?.map((part) => alphabet[Number.parseInt(part, 2)])
      .join('') ?? ''
  );
}
function secretBytes(secret: string) {
  if (!/^[A-Z2-7]{32}$/u.test(secret)) throw new Error('invalid_totp_secret');
  const bits = Array.from(secret, (letter) =>
    alphabet.indexOf(letter).toString(2).padStart(5, '0'),
  ).join('');
  return Buffer.from(bits.match(/.{8}/gu)?.map((part) => Number.parseInt(part, 2)) ?? []);
}
export function totpCode(secret: string, counter: number) {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', secretBytes(secret)).update(bytes).digest();
  const offset = (digest.at(-1) ?? 0) & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export function verifyTotp(secret: string, code: string, lastCounter = -1, now = Date.now()) {
  if (!/^\d{6}$/u.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const counter of [current, current - 1, current + 1]) {
    if (
      counter > lastCounter &&
      timingSafeEqual(Buffer.from(totpCode(secret, counter)), Buffer.from(code))
    )
      return counter;
  }
  return null;
}
export function encryptTotp(secret: string, applicationSecret: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm',
    createHash('sha256').update(applicationSecret).digest(),
    nonce,
  );
  const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString('base64url');
}
export function decryptTotp(encrypted: string, applicationSecret: string) {
  const bytes = Buffer.from(encrypted, 'base64url');
  const cipher = createDecipheriv(
    'aes-256-gcm',
    createHash('sha256').update(applicationSecret).digest(),
    bytes.subarray(0, 12),
  );
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}
export function recoveryHash(code: string) {
  return createHash('sha256').update(code.replaceAll('-', '').toLowerCase()).digest('hex');
}
